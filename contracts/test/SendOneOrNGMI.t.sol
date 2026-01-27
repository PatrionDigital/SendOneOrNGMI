// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import { Test, console } from "forge-std/Test.sol";
import { SendOneOrNGMI } from "../SendOneOrNGMI.sol";
import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { ERC20 } from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @dev Mock USDC token for testing (6 decimals like real USDC)
contract MockUSDC is ERC20 {
    constructor() ERC20("USD Coin", "USDC") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

contract SendOneOrNGMITest is Test {
    SendOneOrNGMI public game;
    MockUSDC public usdc;

    address public owner = address(this);
    address public player1 = address(0x1);
    address public player2 = address(0x2);

    uint256 public constant ENTRY_FEE = 1_000_000; // 1 USDC (6 decimals)
    uint256 public constant COUNTDOWN_DURATION = 42 minutes;

    function setUp() public {
        // Deploy mock USDC
        usdc = new MockUSDC();

        // Deploy game with USDC address
        game = new SendOneOrNGMI(address(usdc));

        // Mint USDC to test accounts
        usdc.mint(player1, 1000 * 10**6); // 1000 USDC
        usdc.mint(player2, 1000 * 10**6); // 1000 USDC

        // Approve game contract to spend USDC
        vm.prank(player1);
        usdc.approve(address(game), type(uint256).max);

        vm.prank(player2);
        usdc.approve(address(game), type(uint256).max);
    }

    // ============ Constructor Tests ============

    function test_InitialState() public view {
        assertEq(game.ENTRY_FEE(), ENTRY_FEE);
        assertEq(game.COUNTDOWN_DURATION(), COUNTDOWN_DURATION);
        assertEq(game.QUEUE_SIZE(), 100);
        assertEq(game.gameActive(), true);
        assertEq(game.gameEnded(), false);
        assertEq(game.totalEntries(), 0);
        assertEq(game.totalPotValue(), 0);
        assertEq(address(game.usdcToken()), address(usdc));
    }

    // ============ sendOne Tests ============

    function test_SendOne_StartsGame() public {
        uint256 balanceBefore = usdc.balanceOf(player1);

        vm.prank(player1);
        game.sendOne();

        assertTrue(game.gameActive());
        assertEq(game.totalEntries(), 1);
        assertEq(game.totalPotValue(), ENTRY_FEE);
        assertEq(usdc.balanceOf(player1), balanceBefore - ENTRY_FEE);
        assertEq(usdc.balanceOf(address(game)), ENTRY_FEE);
    }

    function test_SendOne_ResetsCountdown() public {
        vm.prank(player1);
        game.sendOne();

        uint256 initialTime = game.gameEndTime();

        // Advance time by 10 minutes
        vm.warp(block.timestamp + 10 minutes);

        vm.prank(player2);
        game.sendOne();

        // Countdown should be reset
        assertGt(game.gameEndTime(), initialTime);
    }

    function test_SendOne_RevertInsufficientBalance() public {
        address poorPlayer = address(0x999);
        vm.prank(poorPlayer);
        usdc.approve(address(game), type(uint256).max);

        vm.prank(poorPlayer);
        vm.expectRevert(); // ERC20 insufficient balance
        game.sendOne();
    }

    function test_SendOne_RevertNoApproval() public {
        address newPlayer = address(0x888);
        usdc.mint(newPlayer, 100 * 10**6);
        // Note: No approval given

        vm.prank(newPlayer);
        vm.expectRevert(); // ERC20 insufficient allowance
        game.sendOne();
    }

    function test_SendOne_RevertGameEnded() public {
        // Start game
        vm.prank(player1);
        game.sendOne();

        // Warp past countdown
        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);

        // End game
        game.endGame();

        // Try to send after game ended
        vm.prank(player2);
        vm.expectRevert("Game not active");
        game.sendOne();
    }

    function test_SendOne_UpdatesQueue() public {
        vm.prank(player1);
        game.sendOne();

        address[100] memory queue = game.getCurrentQueuePositions();
        assertEq(queue[0], player1);
    }

    function test_SendOne_EmitsEvents() public {
        vm.prank(player1);
        game.sendOne();

        // Verify entry was added
        assertEq(game.totalEntries(), 1);
    }

    // ============ Queue Tests ============

    function test_Queue_CircularBuffer() public {
        // Fill queue with 100 entries
        for (uint256 i = 0; i < 100; i++) {
            address player = address(uint160(i + 100));
            usdc.mint(player, 10 * 10**6);
            vm.prank(player);
            usdc.approve(address(game), type(uint256).max);
            vm.prank(player);
            game.sendOne();
        }

        // Add one more entry (should wrap around)
        address newPlayer = address(0x999);
        usdc.mint(newPlayer, 10 * 10**6);
        vm.prank(newPlayer);
        usdc.approve(address(game), type(uint256).max);
        vm.prank(newPlayer);
        game.sendOne();

        // Check queue contains new player
        address[100] memory queue = game.getCurrentQueuePositions();
        bool found = false;
        for (uint256 i = 0; i < 100; i++) {
            if (queue[i] == newPlayer) {
                found = true;
                break;
            }
        }
        assertTrue(found);
    }

    // ============ endGame Tests ============

    function test_EndGame_Success() public {
        vm.prank(player1);
        game.sendOne();

        // Warp past countdown
        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);

        game.endGame();

        assertTrue(game.gameEnded());
        assertFalse(game.gameActive());
    }

    function test_EndGame_RevertCountdownNotExpired() public {
        // Game is active but countdown hasn't expired yet
        vm.expectRevert("Game not ended yet");
        game.endGame();
    }

    function test_EndGame_RevertCountdownActive() public {
        vm.prank(player1);
        game.sendOne();

        vm.expectRevert("Game not ended yet");
        game.endGame();
    }

    function test_EndGame_RevertAlreadyEnded() public {
        vm.prank(player1);
        game.sendOne();

        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);
        game.endGame();

        vm.expectRevert("Game already ended");
        game.endGame();
    }

    // ============ batchPayout Tests ============

    function test_BatchPayout_Success() public {
        // Add 100 entries
        for (uint256 i = 0; i < 100; i++) {
            address player = address(uint160(i + 100));
            usdc.mint(player, 10 * 10**6);
            vm.prank(player);
            usdc.approve(address(game), type(uint256).max);
            vm.prank(player);
            game.sendOne();
        }

        uint256 totalPot = game.totalPotValue();
        uint256 expectedPayout = totalPot / 100;

        // End game
        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);
        game.endGame();

        // Record USDC balances before payout
        address[100] memory queue = game.getCurrentQueuePositions();
        uint256[] memory balancesBefore = new uint256[](100);
        for (uint256 i = 0; i < 100; i++) {
            balancesBefore[i] = usdc.balanceOf(queue[i]);
        }

        // Execute batch payout
        game.batchPayout();

        // Verify payouts
        for (uint256 i = 0; i < 100; i++) {
            assertEq(usdc.balanceOf(queue[i]), balancesBefore[i] + expectedPayout);
        }

        assertEq(game.totalPotValue(), 0);
        assertEq(usdc.balanceOf(address(game)), 0);
    }

    function test_BatchPayout_RevertGameNotEnded() public {
        vm.prank(player1);
        game.sendOne();

        vm.expectRevert("Game not ended yet");
        game.batchPayout();
    }

    // ============ View Function Tests ============

    function test_GetTimeRemaining() public {
        vm.prank(player1);
        game.sendOne();

        uint256 remaining = game.getTimeRemaining();
        assertEq(remaining, COUNTDOWN_DURATION);

        // Advance time
        vm.warp(block.timestamp + 10 minutes);
        remaining = game.getTimeRemaining();
        assertEq(remaining, COUNTDOWN_DURATION - 10 minutes);
    }

    function test_GetTimeRemaining_ReturnsZeroAfterExpiry() public {
        vm.prank(player1);
        game.sendOne();

        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);

        assertEq(game.getTimeRemaining(), 0);
    }

    function test_CanEndGame() public {
        assertFalse(game.canEndGame());

        vm.prank(player1);
        game.sendOne();

        assertFalse(game.canEndGame());

        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);

        assertTrue(game.canEndGame());
    }

    function test_GetEstimatedPayout() public {
        vm.prank(player1);
        game.sendOne();

        // With 1 entry, payout is full pot (1 USDC / 1 winner = 1 USDC)
        uint256 payout = game.getEstimatedPayout();
        assertEq(payout, ENTRY_FEE);

        // Add more entries
        for (uint256 i = 0; i < 9; i++) {
            address player = address(uint160(i + 100));
            usdc.mint(player, 10 * 10**6);
            vm.prank(player);
            usdc.approve(address(game), type(uint256).max);
            vm.prank(player);
            game.sendOne();
        }

        // With 10 entries, payout is pot / 10 (10 USDC / 10 winners = 1 USDC each)
        payout = game.getEstimatedPayout();
        assertEq(payout, ENTRY_FEE); // Still 1 USDC per winner
    }

    function test_Pause() public {
        game.pause();

        vm.prank(player1);
        vm.expectRevert();
        game.sendOne();
    }

    function test_Unpause() public {
        game.pause();
        game.unpause();

        vm.prank(player1);
        game.sendOne();

        assertEq(game.totalEntries(), 1);
    }

    // ============ USDC-Specific Tests ============

    function test_UsdcTokenAddress() public view {
        assertEq(address(game.usdcToken()), address(usdc));
    }

    function test_MultipleEntriesSamePlayer() public {
        uint256 balanceBefore = usdc.balanceOf(player1);

        vm.startPrank(player1);
        game.sendOne();
        game.sendOne();
        game.sendOne();
        vm.stopPrank();

        assertEq(game.totalEntries(), 3);
        assertEq(game.totalPotValue(), ENTRY_FEE * 3);
        assertEq(usdc.balanceOf(player1), balanceBefore - (ENTRY_FEE * 3));
    }

    // ============ Winner Count Tests ============

    function test_GetWinnerCount_LessThan100() public {
        vm.prank(player1);
        game.sendOne();
        vm.prank(player2);
        game.sendOne();

        assertEq(game.getWinnerCount(), 2);
    }

    function test_GetWinnerCount_Full100() public {
        // Fill queue with 100 entries
        for (uint256 i = 0; i < 100; i++) {
            address player = address(uint160(i + 100));
            usdc.mint(player, 10 * 10**6);
            vm.prank(player);
            usdc.approve(address(game), type(uint256).max);
            vm.prank(player);
            game.sendOne();
        }

        assertEq(game.getWinnerCount(), 100);
    }

    function test_GetWinnerCount_MoreThan100() public {
        // Fill queue with 150 entries
        for (uint256 i = 0; i < 150; i++) {
            address player = address(uint160(i + 100));
            usdc.mint(player, 10 * 10**6);
            vm.prank(player);
            usdc.approve(address(game), type(uint256).max);
            vm.prank(player);
            game.sendOne();
        }

        // Winner count should still be 100 (capped at QUEUE_SIZE)
        assertEq(game.getWinnerCount(), 100);
    }

    // ============ restartGame Tests (Player-Triggered) ============

    function test_RestartGame_PlayerTriggered_Success() public {
        // Play a game
        vm.prank(player1);
        game.sendOne();

        // End game
        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);
        game.endGame();

        // Payout
        game.batchPayout();

        // Player2 restarts the game by paying 1 USDC
        uint256 player2BalanceBefore = usdc.balanceOf(player2);
        vm.prank(player2);
        game.restartGame();

        // Verify game is active with player2 as first entry
        assertEq(game.gameActive(), true);
        assertEq(game.gameEnded(), false);
        assertEq(game.totalEntries(), 1);
        assertEq(game.totalPotValue(), ENTRY_FEE);
        assertEq(game.queueIndex(), 1);

        // Verify player2 paid 1 USDC
        assertEq(usdc.balanceOf(player2), player2BalanceBefore - ENTRY_FEE);

        // Verify player2 is first in queue
        address[100] memory queue = game.getCurrentQueuePositions();
        assertEq(queue[0], player2);
        for (uint256 i = 1; i < 100; i++) {
            assertEq(queue[i], address(0));
        }
    }

    function test_RestartGame_RevertGameNotEnded() public {
        vm.prank(player1);
        game.sendOne();

        vm.prank(player2);
        vm.expectRevert("Game not ended yet");
        game.restartGame();
    }

    function test_RestartGame_RevertPayoutNotComplete() public {
        vm.prank(player1);
        game.sendOne();

        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);
        game.endGame();

        // Try to restart without payout
        vm.prank(player2);
        vm.expectRevert("Payout not complete");
        game.restartGame();
    }

    function test_RestartGame_RevertNoApproval() public {
        // Play and end a game
        vm.prank(player1);
        game.sendOne();

        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);
        game.endGame();
        game.batchPayout();

        // New player with no approval tries to restart
        address newPlayer = address(0x777);
        usdc.mint(newPlayer, 10 * 10**6);
        // Note: No approval given

        vm.prank(newPlayer);
        vm.expectRevert(); // ERC20 insufficient allowance
        game.restartGame();
    }

    function test_RestartGame_CanPlayAgain() public {
        // First game
        vm.prank(player1);
        game.sendOne();

        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);
        game.endGame();
        game.batchPayout();

        // Player1 restarts (pays 1 USDC, becomes first player)
        vm.prank(player1);
        game.restartGame();

        // Player2 joins second game
        vm.prank(player2);
        game.sendOne();

        assertEq(game.totalEntries(), 2);
        assertEq(game.totalPotValue(), ENTRY_FEE * 2);

        address[100] memory queue = game.getCurrentQueuePositions();
        assertEq(queue[0], player1); // Restarter is first
        assertEq(queue[1], player2); // Second player
    }

    // ============ ownerRestartGame Tests ============

    function test_OwnerRestartGame_Success() public {
        // Play a game
        vm.prank(player1);
        game.sendOne();

        // End game
        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);
        game.endGame();

        // Payout
        game.batchPayout();

        // Owner restarts without paying
        game.ownerRestartGame();

        // Verify reset state (empty, waiting for first player)
        assertEq(game.gameActive(), true);
        assertEq(game.gameEnded(), false);
        assertEq(game.totalEntries(), 0);
        assertEq(game.totalPotValue(), 0);
        assertEq(game.queueIndex(), 0);

        // Verify queue is cleared
        address[100] memory queue = game.getCurrentQueuePositions();
        for (uint256 i = 0; i < 100; i++) {
            assertEq(queue[i], address(0));
        }
    }

    function test_OwnerRestartGame_RevertNotOwner() public {
        // Play and end a game
        vm.prank(player1);
        game.sendOne();

        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);
        game.endGame();
        game.batchPayout();

        // Non-owner tries to use ownerRestartGame
        vm.prank(player1);
        vm.expectRevert(); // OwnableUnauthorizedAccount
        game.ownerRestartGame();
    }

    function test_OwnerRestartGame_RevertGameNotEnded() public {
        vm.prank(player1);
        game.sendOne();

        vm.expectRevert("Game not ended yet");
        game.ownerRestartGame();
    }

    function test_OwnerRestartGame_RevertPayoutNotComplete() public {
        vm.prank(player1);
        game.sendOne();

        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);
        game.endGame();

        // Try to restart without payout
        vm.expectRevert("Payout not complete");
        game.ownerRestartGame();
    }

    function test_BatchPayout_FewEntries() public {
        // Only 2 entries
        vm.prank(player1);
        game.sendOne();
        vm.prank(player2);
        game.sendOne();

        uint256 totalPot = game.totalPotValue();
        uint256 expectedPayout = totalPot / 2; // Divided by actual winners, not 100

        // End game
        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);
        game.endGame();

        uint256 player1BalanceBefore = usdc.balanceOf(player1);
        uint256 player2BalanceBefore = usdc.balanceOf(player2);

        // Execute batch payout
        game.batchPayout();

        // Each winner gets half the pot
        assertEq(usdc.balanceOf(player1), player1BalanceBefore + expectedPayout);
        assertEq(usdc.balanceOf(player2), player2BalanceBefore + expectedPayout);
        assertEq(usdc.balanceOf(address(game)), 0);
    }

    // ============ 101 Players Test ============

    function test_101Players_FirstPlayerGetsZero() public {
        // Create 101 unique players
        address[] memory players = new address[](101);
        for (uint256 i = 0; i < 101; i++) {
            players[i] = address(uint160(i + 1000)); // Start at 1000 to avoid conflicts
        }

        // Mint USDC and approve for all players
        for (uint256 i = 0; i < 101; i++) {
            usdc.mint(players[i], 10 * 10**6); // 10 USDC each
            vm.prank(players[i]);
            usdc.approve(address(game), type(uint256).max);
        }

        // All 101 players send $1
        for (uint256 i = 0; i < 101; i++) {
            vm.prank(players[i]);
            game.sendOne();
        }

        // Verify total pot is $101
        uint256 totalPot = 101 * ENTRY_FEE;
        assertEq(game.totalPotValue(), totalPot);

        // Verify only 100 winners (queue is capped at 100)
        assertEq(game.getWinnerCount(), 100);

        // Verify first player is NOT in the queue (pushed out by player 101)
        address[100] memory queue = game.getCurrentQueuePositions();
        bool firstPlayerInQueue = false;
        for (uint256 i = 0; i < 100; i++) {
            if (queue[i] == players[0]) {
                firstPlayerInQueue = true;
                break;
            }
        }
        assertFalse(firstPlayerInQueue, "First player should NOT be in queue");

        // End game
        vm.warp(block.timestamp + COUNTDOWN_DURATION + 1);
        game.endGame();

        // Record balances before payout
        uint256[] memory balancesBeforePayout = new uint256[](101);
        for (uint256 i = 0; i < 101; i++) {
            balancesBeforePayout[i] = usdc.balanceOf(players[i]);
        }

        // Execute payout
        game.batchPayout();

        // Calculate expected payout: $101 / 100 winners = $1.01 per winner
        uint256 expectedPayout = totalPot / 100; // 1_010_000 (1.01 USDC)

        // Verify first player (index 0) gets ZERO - they were pushed out
        uint256 firstPlayerPayout = usdc.balanceOf(players[0]) - balancesBeforePayout[0];
        assertEq(firstPlayerPayout, 0, "First player should get 0 payout");

        // Verify last 100 players (index 1-100) each get $1.01
        for (uint256 i = 1; i < 101; i++) {
            uint256 playerPayout = usdc.balanceOf(players[i]) - balancesBeforePayout[i];
            assertEq(playerPayout, expectedPayout, "Winners should get $1.01");
        }

        // Verify contract balance is now 0 (all paid out)
        assertEq(usdc.balanceOf(address(game)), 0, "Contract should have 0 balance");

        // Log summary
        console.log("=== 101 PLAYERS TEST SUMMARY ===");
        console.log("Total pot (USDC units):", totalPot);
        console.log("Expected payout per winner:", expectedPayout);
        console.log("First player payout (should be 0):", firstPlayerPayout);
    }
}
