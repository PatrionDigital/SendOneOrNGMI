// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title SendOneOrNGMI
 * @notice A game-theoretic experiment where the last 100 people to send $1 USDC
 *         split the entire pot when a 42-minute countdown expires.
 * @dev Every transaction resets the timer. Batch payout distributes to all winners in one tx.
 *      Uses USDC (6 decimals) for payments instead of ETH.
 */
contract SendOneOrNGMI is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    // ============ Constants ============
    uint256 public constant ENTRY_FEE = 1_000_000; // 1 USDC (6 decimals)
    uint256 public constant QUEUE_SIZE = 100;
    uint256 public constant COUNTDOWN_DURATION = 42 minutes;

    // ============ Immutables ============
    IERC20 public immutable usdcToken;

    // ============ State Variables ============
    address[100] public winnerQueue;
    uint256 public queueIndex;
    uint256 public totalEntries;
    uint256 public gameEndTime;
    uint256 public totalPotValue;
    bool public gameActive;
    bool public gameEnded;

    mapping(address => uint256) public userEntries;
    mapping(address => uint256) public userPosition;

    // ============ Events ============
    event EntryAdded(address indexed user, uint256 position, uint256 newCountdown, uint256 potValue);
    event GameEnded(address[100] winners, uint256 payoutPerWinner, uint256 timestamp);
    event CountdownReset(uint256 newEndTime);
    event BatchPayoutExecuted(uint256 totalPaid, uint256 timestamp);
    event GameRestarted(uint256 timestamp);

    // ============ Constructor ============
    constructor(address _usdcToken) Ownable(msg.sender) {
        require(_usdcToken != address(0), "Invalid USDC address");
        usdcToken = IERC20(_usdcToken);
        gameActive = true;
        gameEnded = false;
        gameEndTime = block.timestamp + COUNTDOWN_DURATION;
    }

    // ============ External Functions ============

    /**
     * @notice Send exactly 1 USDC to enter the game
     * @dev User must approve this contract to spend their USDC first.
     *      Adds sender to circular queue and resets 42-minute countdown.
     */
    function sendOne() external nonReentrant {
        require(gameActive, "Game not active");
        require(!gameEnded, "Game has ended");
        require(block.timestamp < gameEndTime, "Game has ended");

        // Transfer USDC from sender to this contract
        usdcToken.safeTransferFrom(msg.sender, address(this), ENTRY_FEE);

        // Add to queue (circular buffer)
        winnerQueue[queueIndex] = msg.sender;

        // Update state
        queueIndex = (queueIndex + 1) % QUEUE_SIZE;
        totalEntries++;
        totalPotValue += ENTRY_FEE;
        userEntries[msg.sender]++;
        userPosition[msg.sender] = totalEntries;

        // Reset countdown to 42 minutes
        gameEndTime = block.timestamp + COUNTDOWN_DURATION;

        emit EntryAdded(msg.sender, totalEntries, gameEndTime, totalPotValue);
        emit CountdownReset(gameEndTime);
    }

    /**
     * @notice End the game when timer expires
     * @dev Can be called by anyone after countdown reaches zero
     */
    function endGame() external nonReentrant {
        require(block.timestamp >= gameEndTime, "Game not ended yet");
        require(gameActive, "Game already ended");
        require(!gameEnded, "Game already ended");

        gameActive = false;
        gameEnded = true;

        emit GameEnded(winnerQueue, totalPotValue / QUEUE_SIZE, block.timestamp);
    }

    /**
     * @notice Batch payout to all winners in a single transaction
     * @dev Distributes USDC pot equally among all non-zero addresses in the queue
     */
    function batchPayout() external nonReentrant {
        require(gameEnded, "Game not ended yet");
        require(totalPotValue > 0, "No funds to distribute");

        // Count actual winners (non-zero addresses)
        uint256 winnerCount = _getWinnerCount();
        require(winnerCount > 0, "No winners in queue");

        uint256 amountPerWinner = totalPotValue / winnerCount;
        uint256 totalPaid = 0;

        // Pay all winners in a single transaction
        for (uint256 i = 0; i < QUEUE_SIZE; i++) {
            address winner = winnerQueue[i];
            if (winner != address(0)) {
                usdcToken.safeTransfer(winner, amountPerWinner);
                totalPaid += amountPerWinner;
            }
        }

        // Clear pot after payout
        totalPotValue = 0;

        emit BatchPayoutExecuted(totalPaid, block.timestamp);
    }

    /**
     * @notice Get number of winners (min of totalEntries and QUEUE_SIZE)
     * @return Number of winners that will receive payout
     */
    function _getWinnerCount() internal view returns (uint256) {
        // Payout is split among min(totalEntries, QUEUE_SIZE)
        if (totalEntries < QUEUE_SIZE) {
            return totalEntries;
        }
        return QUEUE_SIZE;
    }

    // ============ View Functions ============

    /**
     * @notice Get remaining time until game ends
     * @return Seconds remaining, or 0 if expired
     */
    function getTimeRemaining() external view returns (uint256) {
        if (block.timestamp >= gameEndTime) return 0;
        return gameEndTime - block.timestamp;
    }

    /**
     * @notice Get all current queue positions
     * @return Array of 100 addresses in the winner queue
     */
    function getCurrentQueuePositions() external view returns (address[100] memory) {
        return winnerQueue;
    }

    /**
     * @notice Get statistics for a specific user
     * @param user Address to query
     * @return entries Number of times user has entered
     * @return position User's last entry position
     * @return inQueue Whether user is currently in the winner queue
     */
    function getUserStats(address user) external view returns (uint256 entries, uint256 position, bool inQueue) {
        entries = userEntries[user];
        position = userPosition[user];

        // Check if user is in current queue
        inQueue = false;
        for (uint256 i = 0; i < QUEUE_SIZE; i++) {
            if (winnerQueue[i] == user) {
                inQueue = true;
                break;
            }
        }
    }

    /**
     * @notice Check if game can be ended
     * @return True if timer expired and game is still active
     */
    function canEndGame() external view returns (bool) {
        return (block.timestamp >= gameEndTime) && gameActive && !gameEnded;
    }

    /**
     * @notice Get estimated payout per winner
     * @return Amount each winner would receive (in USDC with 6 decimals)
     */
    function getEstimatedPayout() external view returns (uint256) {
        if (totalPotValue == 0) return 0;
        uint256 winnerCount = _getWinnerCount();
        if (winnerCount == 0) return 0;
        return totalPotValue / winnerCount;
    }

    /**
     * @notice Get the number of current winners in the queue
     * @return Number of non-zero addresses in the winner queue
     */
    function getWinnerCount() external view returns (uint256) {
        return _getWinnerCount();
    }

    // ============ Admin Functions ============

    /**
     * @notice Pause the game (emergency only)
     */
    function pause() external onlyOwner {
        gameActive = false;
    }

    /**
     * @notice Unpause the game and reset timer
     */
    function unpause() external onlyOwner {
        require(!gameEnded, "Cannot unpause ended game");
        gameActive = true;
        gameEndTime = block.timestamp + COUNTDOWN_DURATION;
    }

    /**
     * @notice Restart the game after it has ended and payouts are complete
     * @dev Anyone can call after game ended and pot is empty
     *      Caller pays 1 USDC and becomes the first player in the new game
     */
    function restartGame() external nonReentrant {
        require(gameEnded, "Game not ended yet");
        require(totalPotValue == 0, "Payout not complete");

        // Transfer USDC from caller - they become first player
        usdcToken.safeTransferFrom(msg.sender, address(this), ENTRY_FEE);

        // Clear winner queue
        for (uint256 i = 0; i < QUEUE_SIZE; i++) {
            winnerQueue[i] = address(0);
        }

        // Reset game state with caller as first entry
        winnerQueue[0] = msg.sender;
        queueIndex = 1;
        totalEntries = 1;
        totalPotValue = ENTRY_FEE;
        userEntries[msg.sender]++;
        userPosition[msg.sender] = 1;
        gameActive = true;
        gameEnded = false;
        gameEndTime = block.timestamp + COUNTDOWN_DURATION;

        emit GameRestarted(block.timestamp);
        emit EntryAdded(msg.sender, 1, gameEndTime, totalPotValue);
    }

    /**
     * @notice Owner-only restart without entry fee (emergency use)
     * @dev For cases where owner needs to restart without paying
     */
    function ownerRestartGame() external onlyOwner {
        require(gameEnded, "Game not ended yet");
        require(totalPotValue == 0, "Payout not complete");

        // Clear winner queue
        for (uint256 i = 0; i < QUEUE_SIZE; i++) {
            winnerQueue[i] = address(0);
        }

        // Reset game state (empty, waiting for first player)
        queueIndex = 0;
        totalEntries = 0;
        gameActive = true;
        gameEnded = false;
        gameEndTime = block.timestamp + COUNTDOWN_DURATION;

        emit GameRestarted(block.timestamp);
    }

}
