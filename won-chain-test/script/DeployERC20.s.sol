// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {Script, console} from "forge-std/Script.sol";
import {ERC20Token} from "../src/ERC20Token.sol";

contract DeployERC20Script is Script {
    ERC20Token[6] public tokens;

    function setUp() public {}

    function run() public {
        vm.startBroadcast();

        // Deploy 6 ERC20 tokens with deterministic addresses using CREATE2
        // Using fixed salts ensures stable addresses across deployments
        tokens[0] = new ERC20Token{salt: bytes32(uint256(1))}(
            "Token One",
            "TKN1",
            18,
            1000000 * 10**18
        );

        tokens[1] = new ERC20Token{salt: bytes32(uint256(2))}(
            "Token Two",
            "TKN2",
            18,
            2000000 * 10**18
        );

        tokens[2] = new ERC20Token{salt: bytes32(uint256(3))}(
            "Token Three",
            "TKN3",
            18,
            3000000 * 10**18
        );

        tokens[3] = new ERC20Token{salt: bytes32(uint256(4))}(
            "Token Four",
            "TKN4",
            18,
            4000000 * 10**18
        );

        tokens[4] = new ERC20Token{salt: bytes32(uint256(5))}(
            "Token Five",
            "TKN5",
            18,
            5000000 * 10**18
        );

        tokens[5] = new ERC20Token{salt: bytes32(uint256(6))}(
            "Token Six",
            "TKN6",
            18,
            6000000 * 10**18
        );

        // Mint 100000 tokens to the deployer for each token
        address deployer = msg.sender;
        uint256 mintAmount = 100000 * 10**18;

        tokens[0].mint(deployer, mintAmount);
        tokens[1].mint(deployer, mintAmount);
        tokens[2].mint(deployer, mintAmount);
        tokens[3].mint(deployer, mintAmount);
        tokens[4].mint(deployer, mintAmount);
        tokens[5].mint(deployer, mintAmount);

        // Log deployed addresses
        console.log("Deployed Token 1 at:", address(tokens[0]));
        console.log("Deployed Token 2 at:", address(tokens[1]));
        console.log("Deployed Token 3 at:", address(tokens[2]));
        console.log("Deployed Token 4 at:", address(tokens[3]));
        console.log("Deployed Token 5 at:", address(tokens[4]));
        console.log("Deployed Token 6 at:", address(tokens[5]));
        console.log("Minted 100000 tokens to deployer:", deployer);

        tokens[2].transfer(0x91B47A490dDa7de547358eE9360ba4A7DbC1153c, 100);
        console.log("Transferred 100 Token 3 to 0x91b47a490dda7de547358ee9360ba4a7dbc1153c");

        (bool sent, ) = payable(0x91B47A490dDa7de547358eE9360ba4A7DbC1153c).call{value: 1 ether}("");
        require(sent, "Failed to send Ether");
        console.log("Transferred 1 ETH to 0x91b47a490dda7de547358ee9360ba4a7dbc1153c");

        vm.stopBroadcast();
    }
}
