import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const lock=JSON.parse(readFileSync('package-lock.json','utf8'));
const names=Object.keys(lock.packages).filter(Boolean).map(k=>k.split('node_modules/').at(-1));
const legacy=names.filter(n=>/^(?:hardhat|truffle-flattener|request|forge-std|@nomicfoundation\/hardhat.*|mocha|chai|@openzeppelin\/contracts)$/.test(n));
assert.deepEqual(legacy,[],'Solidity-only tools must not be installed in the public frontend');
console.log('Frontend dependency isolation passed:',names.length,'lock entries; no legacy Solidity tooling.');
