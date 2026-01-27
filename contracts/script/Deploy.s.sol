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
 * Usage with Trezor Hardware Wallet:
 *   # Check Trezor address first
 *   cast wallet address --trezor
 *
 *   # Check Base ETH balance
 *   cast balance $(cast wallet address --trezor) --rpc-url base --ether
 *
 *   # Dry run (no broadcast) - verify everything looks correct
 *   forge script contracts/script/Deploy.s.sol:DeploySendOneOrNGMI \
 *     --rpc-url base \
 *     --trezor
 *
 *   # Deploy to Base Mainnet with Trezor
 *   forge script contracts/script/Deploy.s.sol:DeploySendOneOrNGMI \
 *     --rpc-url base \
 *     --trezor \
 *     --broadcast \
 *     --verify \
 *     --etherscan-api-key $BASESCAN_API_KEY
 *
 *   # Deploy to Base Sepolia (testnet) with Trezor
 *   forge script contracts/script/Deploy.s.sol:DeploySendOneOrNGMI \
 *     --rpc-url base-sepolia \
 *     --trezor \
 *     --broadcast \
 *     --verify \
 *     --etherscan-api-key $BASESCAN_API_KEY
 *
 * Alternative: Direct deployment with forge create
 *   forge create contracts/SendOneOrNGMI.sol:SendOneOrNGMI \
 *     --rpc-url base \
 *     --trezor \
 *     --broadcast \
 *     --verify \
 *     --etherscan-api-key $BASESCAN_API_KEY \
 *     --constructor-args 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
 */
contract DeploySendOneOrNGMI is Script {
    // USDC addresses
    address constant USDC_BASE_SEPOLIA = 0x036CbD53842c5426634e7929541eC2318f3dCF7e;
    address constant USDC_BASE_MAINNET = 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913;

    function setUp() public { }

    function run() external returns (SendOneOrNGMI) {
        // Determine USDC address based on chain ID
        address usdcAddress;
        if (block.chainid == 84532) {
            // Base Sepolia
            usdcAddress = USDC_BASE_SEPOLIA;
            console.log("Deploying to Base Sepolia (testnet)");
        } else if (block.chainid == 8453) {
            // Base Mainnet
            usdcAddress = USDC_BASE_MAINNET;
            console.log("Deploying to Base Mainnet (PRODUCTION)");
        } else {
            revert("Unsupported chain. Use Base Sepolia (84532) or Base Mainnet (8453)");
        }

        console.log("Chain ID:", block.chainid);
        console.log("Using USDC address:", usdcAddress);

        // Trezor will handle signing - no private key needed in script
        vm.startBroadcast();

        SendOneOrNGMI game = new SendOneOrNGMI(usdcAddress);

        console.log("");
        console.log("========================================");
        console.log("SendOneOrNGMI deployed to:", address(game));
        console.log("========================================");
        console.log("Entry Fee:", game.ENTRY_FEE(), "(1 USDC with 6 decimals)");
        console.log("Countdown Duration:", game.COUNTDOWN_DURATION(), "seconds (42 minutes)");
        console.log("Queue Size:", game.QUEUE_SIZE());
        console.log("");
        console.log("IMPORTANT: Update NEXT_PUBLIC_CONTRACT_ADDRESS in Vercel:");
        console.log(address(game));

        vm.stopBroadcast();

        return game;
    }
}
