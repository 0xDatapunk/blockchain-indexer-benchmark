import { ethers } from 'ethers';
import SwapABI from '../../abi/Swap.json';

export class SwapContract {
    private static readonly SWAP_SELECTOR = '0x38ed1739';
    private static readonly iface = new ethers.Interface(SwapABI);

    static decodeSwapParams(input: string): {
        amountIn: bigint;
        amountOutMin: bigint;
        path: string[];
        to: string;
        deadline: bigint;
    } | null {
        try {
            // Check if it's a swapExactTokensForTokens call
            if (!input.startsWith(this.SWAP_SELECTOR)) {
                return null;
            }

            // Decode the function data
            const decoded = this.iface.parseTransaction({ data: input });
            if (!decoded) {
                return null;
            }

            // Extract and validate parameters
            const [amountIn, amountOutMin, path, to, deadline] = decoded.args;

            // Validate addresses
            if (!ethers.isAddress(to)) {
                return null;
            }

            // Validate path array
            if (!Array.isArray(path) || path.length === 0) {
                return null;
            }

            // Validate all addresses in path
            for (const addr of path) {
                if (!ethers.isAddress(addr)) {
                    return null;
                }
            }

            return {
                amountIn: amountIn,
                amountOutMin: amountOutMin,
                path: path.map(addr => addr.toLowerCase()),
                to: to.toLowerCase(),
                deadline: deadline
            };
        } catch (error) {
            console.error('Error decoding swap params:', error);
            return null;
        }
    }
} 