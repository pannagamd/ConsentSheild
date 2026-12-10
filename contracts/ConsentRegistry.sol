// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ConsentRegistry {
    struct Record {
        address owner;
        uint64 timestamp;
    }

    mapping(bytes32 => Record) public records;

    event Registered(bytes32 indexed hash, address indexed owner);

    function register(bytes32 h) external {
        require(records[h].owner == address(0), "Already registered");
        records[h] = Record(msg.sender, uint64(block.timestamp));
        emit Registered(h, msg.sender);
    }
}
