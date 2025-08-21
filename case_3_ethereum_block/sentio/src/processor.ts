import { SentioProcessor } from './types/eth/sentio.js'
import { Block } from './schema/schema.js'
import { Counter } from '@sentio/sdk'

const blockProcessingTime = Counter.register("block_processing_time") 

SentioProcessor.bind({ address: "0x0000000000000000000000000000000000000000", 
    startBlock: 0, endBlock: 100000 })
    .onBlockInterval(async (block, ctx) => {
        const startTime = Date.now()
        
        const blockEntity = new Block({
            id: `${ctx.chainId}_${block.number}`,
            number: BigInt(block.number),
            hash: block.hash || '',
            parentHash: block.parentHash || '',
            timestamp: BigInt(block.timestamp || 0)
        })
        await ctx.store.upsert(blockEntity);
        
        // Record processing time
        const processingTime = Date.now() - startTime
        blockProcessingTime.add(ctx, processingTime, { chainId: ctx.chainId.toString() })
        ctx.eventLogger.emit('block_processing_time', 
            { block: ctx.blockNumber.toString(), startTime: startTime, endTime: Date.now() })
    }, 1, 1)
