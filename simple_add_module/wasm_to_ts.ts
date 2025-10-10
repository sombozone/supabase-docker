#!/usr/bin/env deno run --allow-read --allow-write

/**
 * wasm_to_ts.ts
 * 
 * 这个脚本用于将WebAssembly文件转换为TypeScript代码
 * 将二进制WASM文件读取并转换为Uint8Array，然后生成TypeScript文件
 */

// 检查命令行参数
if (Deno.args.length < 1 || Deno.args.length > 2) {
  console.error("用法: deno run --allow-read --allow-write wasm_to_ts.ts <wasm文件路径> [输出ts文件路径]");
  Deno.exit(1);
}

const wasmFilePath = Deno.args[0];
const outputFilePath = Deno.args.length > 1 ? Deno.args[1] : "wasm_code.ts";

async function convertWasmToTs() {
  try {
    console.log(`读取WASM文件: ${wasmFilePath}`);
    
    // 读取WASM文件
    const wasmBytes = await Deno.readFile(wasmFilePath);
    
    // 将二进制数据转换为数组
    const wasmArray = Array.from(wasmBytes);
    
    // 生成TypeScript代码
    const tsCode = `// Generated from: ${wasmFilePath}
export const wasmCode = new Uint8Array([${wasmArray.join(", ")}]);`;
    
    // 写入TypeScript文件
    await Deno.writeTextFile(outputFilePath, tsCode);
    
    console.log(`成功将WASM文件转换为TypeScript代码并保存到: ${outputFilePath}`);
    console.log(`文件大小: WASM=${wasmBytes.length}字节, TS=${tsCode.length}字节`);
  } catch (error) {
    console.error("转换过程中出错:", error);
    Deno.exit(1);
  }
}

// 执行转换
convertWasmToTs();