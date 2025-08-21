import {TypeormDatabase} from '@subsquid/typeorm-store'
import {processor} from './processor.js'
import {Swap} from './model/generated/swap.model.js'
import { SwapContract } from './abi/Swap.js'

// Constants for chunked processing
const BATCH_SIZE = 5 // Process very small batches at a time

processor.run(new TypeormDatabase(), async (ctx) => {
    // Process and store swaps block by block to reduce memory usage
    for (let block of ctx.blocks) {
        let blockSwaps: Swap[] = []
        let blockHeight = block.header.height
        
        // Print current block for monitoring progress
        if (blockHeight % 1000 === 0) {
            ctx.log.info(`Processing block ${blockHeight}...`)
        }
        
        for (let trace of block.traces) {
            // Skip if trace doesn't have a transaction
            if (!trace.transaction) {
                continue
            }
            
            const transaction = trace.transaction;
            
            // Skip if not a call or doesn't have action
            if (trace.type !== 'call' || !('action' in trace)) {
                continue;
            }
            
            // Skip if action doesn't exist or doesn't have input
            if (!trace.action || !trace.action.input) {
                continue;
            }
            
            const input = trace.action.input
            
            // Decode swap parameters using ethers.js
            const swapParams = SwapContract.decodeSwapParams(input);
            if (!swapParams) {
                continue;
            }
            
            try {
                // Create unique ID for this swap using trace address path
                const txHash = transaction.hash
                
                // Get trace address path - join with dash for consistent format
                // If not available, use '0' as default
                const traceAddressPath = trace.traceAddress ? trace.traceAddress.join('-') : '0';
                const id = `${txHash}-${traceAddressPath}`;
                
                // Get transaction sender as 'from'
                const fromAddress = transaction.from.toLowerCase()
                
                // Create swap entity
                const swap = new Swap({
                    id: id,
                    blockNumber: BigInt(blockHeight),
                    transactionHash: txHash,
                    from: fromAddress,
                    to: swapParams.to,
                    amountIn: swapParams.amountIn,
                    amountOutMin: swapParams.amountOutMin,
                    deadline: swapParams.deadline,
                    path: swapParams.path.join(','),
                    pathLength: swapParams.path.length
                })
                
                // Add to current block batch
                blockSwaps.push(swap)
                
                // If we've reached the mini-batch size, save immediately to avoid memory accumulation
                if (blockSwaps.length >= BATCH_SIZE) {
                    await ctx.store.insert(blockSwaps)
                    // Clear after saving to free memory
                    blockSwaps = []
                }
            } catch (error) {
                ctx.log.error(`Error processing swap in tx ${transaction.hash}: ${error}`)
            }
        }
        
        // Save any remaining swaps for this block
        if (blockSwaps.length > 0) {
            await ctx.store.insert(blockSwaps)
        }
    }
    
    ctx.log.info(`Completed processing blocks ${ctx.blocks[0].header.height} to ${ctx.blocks[ctx.blocks.length-1].header.height}`)
}) 