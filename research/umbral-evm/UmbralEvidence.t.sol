// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.30;
import {UmbralFragmentV2} from "../src/UmbralFragmentV2_flat.sol";

interface Vm {
    function deal(address, uint256) external;
    function prank(address) external;
    function startPrank(address) external;
    function stopPrank() external;
    function expectRevert(bytes4) external;
    function expectRevert() external;
}
contract RefusingReceiver {
    UmbralFragmentV2 immutable token;
    constructor(UmbralFragmentV2 t) {token=t;}
    function mint() external payable {token.mintFragment{value:msg.value}("metadata.json");}
    function burn(uint256 id) external {token.burn(id);}
    function onERC721Received(address,address,uint256,bytes calldata) external pure returns(bytes4) {return 0x150b7a02;}
    receive() external payable {revert("reject ETH");}
}
contract ReentrantReceiver {
    UmbralFragmentV2 immutable token;
    bool public attempted;
    bool public nestedSucceeded;
    uint256 public received;
    constructor(UmbralFragmentV2 t) {token=t;}
    function mint() external payable {token.mintFragment{value:msg.value}("metadata.json");}
    function burn(uint256 id) external {token.burn(id);}
    function onERC721Received(address,address,uint256,bytes calldata) external pure returns(bytes4) {return 0x150b7a02;}
    receive() external payable {
        received += msg.value;
        if (!attempted) {
            attempted=true;
            (nestedSucceeded,)=address(token).call(abi.encodeCall(token.burn,(2)));
        }
    }
}
contract UmbralEvidenceTest {
    Vm constant vm=Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    UmbralFragmentV2 token;
    address constant ALICE=address(0xA11CE);
    address constant BOB=address(0xB0B);
    uint256 constant PRICE=0.012 ether;
    uint256 constant REFUND=0.01 ether;
    function setUp() public {
        token=new UmbralFragmentV2("ipfs://test/",address(this));
        vm.deal(ALICE,100 ether); vm.deal(BOB,100 ether); vm.deal(address(this),100 ether);
    }
    receive() external payable {}
    function eq(uint256 a,uint256 b) internal pure {require(a==b,"not equal");}
    function checkReserve() internal view {
        eq(token.requiredReserve(),token.totalSupply()*REFUND);
        require(address(token).balance>=token.requiredReserve(),"insolvent");
        eq(token.surplus(),address(token).balance-token.requiredReserve());
        require(token.mintedEver()>=token.totalSupply()&&token.mintedEver()<=1000,"supply invariant");
    }
    function mint(address to) internal {
        vm.prank(to); token.mintFragment{value:PRICE}("metadata.json");
    }
    function testMintExactBackingAndMetadata() public {
        mint(ALICE);eq(token.mintedEver(),1);eq(token.totalSupply(),1);
        require(token.ownerOf(1)==ALICE,"owner");
        require(keccak256(bytes(token.tokenURI(1)))==keccak256(bytes("ipfs://test/metadata.json")),"metadata");
        eq(address(token).balance,PRICE);eq(token.surplus(),PRICE-REFUND);checkReserve();
    }
    function testRejectUnderpayment() public {
        vm.prank(ALICE);vm.expectRevert(UmbralFragmentV2.IncorrectMintValue.selector);
        token.mintFragment{value:PRICE-1}("x");eq(token.mintedEver(),0);checkReserve();
    }
    function testRejectOverpayment() public {
        vm.prank(ALICE);vm.expectRevert(UmbralFragmentV2.IncorrectMintValue.selector);
        token.mintFragment{value:PRICE+1}("x");eq(token.mintedEver(),0);checkReserve();
    }
    function testTransferThenRedeemExactETH() public {
        mint(ALICE);vm.prank(ALICE);token.transferFrom(ALICE,BOB,1);
        uint256 before=BOB.balance;
        vm.prank(BOB);token.burn(1);
        eq(BOB.balance-before,REFUND);eq(token.totalSupply(),0);eq(token.mintedEver(),1);
        require(token.burned(1),"burn flag");vm.expectRevert();token.ownerOf(1);checkReserve();
    }
    function testApprovedOperatorCannotRedeem() public {
        mint(ALICE);vm.prank(ALICE);token.approve(BOB,1);
        vm.prank(BOB);vm.expectRevert(UmbralFragmentV2.NotTokenOwner.selector);token.burn(1);
        eq(token.totalSupply(),1);checkReserve();
    }
    function testRejectDoubleBurnAndNeverReuseID() public {
        mint(ALICE);vm.prank(ALICE);token.burn(1);
        vm.prank(ALICE);vm.expectRevert();token.burn(1);
        mint(ALICE);require(token.ownerOf(2)==ALICE,"id reused");eq(token.mintedEver(),2);checkReserve();
    }
    function testPartialAndFullWithdrawalPreserveReserve() public {
        mint(ALICE);mint(BOB);
        uint256 before=address(this).balance;
        token.withdrawSurplus(payable(address(this)),0.001 ether);
        token.withdrawAllSurplus(payable(address(this)));
        eq(address(this).balance-before,0.004 ether);eq(address(token).balance,0.02 ether);
        checkReserve();vm.prank(ALICE);token.burn(1);vm.prank(BOB);token.burn(2);
        eq(address(token).balance,0);checkReserve();
    }
    function testRejectExcessAndUnauthorizedWithdrawal() public {
        mint(ALICE);
        uint256 excess=token.surplus()+1;
        vm.expectRevert(UmbralFragmentV2.InsufficientSurplus.selector);
        token.withdrawSurplus(payable(address(this)),excess);
        vm.prank(BOB);vm.expectRevert();token.withdrawAllSurplus(payable(BOB));
        eq(address(token).balance,PRICE);checkReserve();
    }
    function testRefundRejectingReceiverRollsBackBurn() public {
        RefusingReceiver r=new RefusingReceiver(token);
        r.mint{value:PRICE}();vm.expectRevert(UmbralFragmentV2.RefundFailed.selector);r.burn(1);
        require(token.ownerOf(1)==address(r),"lost NFT");
        require(!token.burned(1),"burn flag survived revert");eq(address(token).balance,PRICE);checkReserve();
    }
    function testReentrantBurnFailsWithoutLosingSecondNFT() public {
        ReentrantReceiver r=new ReentrantReceiver(token);
        r.mint{value:PRICE}();r.mint{value:PRICE}();r.burn(1);
        require(r.attempted()&&!r.nestedSucceeded(),"reentrant burn accepted");
        eq(r.received(),REFUND);require(token.ownerOf(2)==address(r),"second NFT lost");checkReserve();
    }
    function testHistoricalCapRemainsClosedAfterBurn() public {
        vm.startPrank(ALICE);
        for(uint256 i;i<1000;i++) token.mintFragment{value:PRICE}("x");
        token.burn(1);vm.expectRevert(UmbralFragmentV2.MaxSupplyReached.selector);
        token.mintFragment{value:PRICE}("x");vm.stopPrank();
        eq(token.mintedEver(),1000);eq(token.totalSupply(),999);checkReserve();
    }
    function testFuzzMixedOperationsMaintainReserve(uint8 raw) public {
        uint256 n=uint256(raw)%20+1;
        for(uint256 i;i<n;i++){mint(ALICE);checkReserve();}
        for(uint256 i=1;i<=n;i++){vm.prank(ALICE);token.burn(i);checkReserve();}
        token.withdrawAllSurplus(payable(address(this)));eq(address(token).balance,0);checkReserve();
    }
    function testStrictERC8060NotClaimed() public view {
        require(!token.supportsInterface(0x88495fe7),"unexpected strict interface claim");
        require(token.supportsInterface(0x80ac58cd),"ERC721 absent");
    }
}
