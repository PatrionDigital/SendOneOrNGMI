// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import { Script, console } from "forge-std/Script.sol";
import { SendOneOrNGMI } from "../SendOneOrNGMI.sol";

/**
 * @title Deploy Script for SendOneOrNGMI
 * @notice Deploys the SendOneOrNGMI contract to Base with USDC support
 *
 * USDC Addresses:
 *   - Base Sepolia: 0x036CbD53842c5426634e7929541eC2318f3dCF7e
 *   - Base Mainnet: 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
 *
 * Usage:
 *   # Deploy to Base Sepolia (testnet)
 *   forge script contracts/script/Deploy.s.sol:DeploySendOneOrNGMI \
 *     --rpc-url $BASE_SEPOLIA_RPC_URL \
 *     --private-key $PRIVATE_KEY \
 *     --broadcast \
 *     --verify
 *
 *   # Deploy to Base Mainnet
 *   forge script contracts/script/Deploy.s.sol:DeploySendOneOrNGMI \
 *     --rpc-url $BASE_RPC_URL \
 *     --private-key $PRIVATE_KEY \
 *     --broadcast \
 *     --verify
 */
contract DeploySendOneOrNGMI is Script {
    // USDC addresses
    address constant USDC_BASE_SEPOLIA = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;
    address constant USDC_BASE_MAINNET = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;

    function setUp() public { }

    function run() public {
        // Handle private key with or without 0x prefix
        string memory pkStr = vm.envString("PRIVATE_KEY");
        uint256 deployerPrivateKey = vm.parseUint(
            bytes(pkStr).length == 64 ? string.concat("0x", pkStr) : pkStr
        );

        // Determine USDC address based on chain ID
        address usdcAddress;
        if (block.chainid == 84532) {
            // Base Sepolia
            usdcAddress = USDC_BASE_SEPOLIA;
            console.log("Deploying to Base Sepolia");
        } else if (block.chainid == 8453) {
            // Base Mainnet
            usdcAddress = USDC_BASE_MAINNET;
            console.log("Deploying to Base Mainnet");
        } else {
            revert("Unsupported chain. Use Base Sepolia (84532) or Base Mainnet (8453)");
        }

        console.log("Using USDC address:", usdcAddress);

        vm.startBroadcast(deployerPrivateKey);

        SendOneOrNGMI game = new SendOneOrNGMI(usdcAddress);

        console.log("SendOneOrNGMI deployed to:", address(game));
        console.log("Entry Fee:", game.ENTRY_FEE(), "USDC (6 decimals = 1 USDC)");
        console.log("Countdown Duration:", game.COUNTDOWN_DURATION(), "seconds");
        console.log("Queue Size:", game.QUEUE_SIZE());

        vm.stopBroadcast();
    }
}
