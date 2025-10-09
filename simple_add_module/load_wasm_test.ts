// load_wasm_test.ts
// 用于加载target目录中的WebAssembly并测试add函数

import { wasmCode } from "./wasm_code.ts";

// 测试用例
const testCases = [
  { a: 1, b: 2, expected: 3 },
  { a: 5, b: 7, expected: 12 },
  { a: 10, b: -5, expected: 5 },
  { a: 0, b: 0, expected: 0 },
  { a: 100, b: 200, expected: 300 }
];

// 测试add函数的通用函数
function testAddFunction(add: (a: number, b: number) => number, testName: string) {
  console.log(`\n测试${testName}:`);
  
  for (const { a, b, expected } of testCases) {
    const result = add(a, b);
    const success = result === expected;
    console.log(`add(${a}, ${b}) = ${result}, ${success ? '✓' : '✗'} ${success ? '正确' : `错误，期望值: ${expected}`}`);
  }
  
  console.log(`${testName}测试完成`);
}

// 从内存中的Uint8Array加载WebAssembly并测试
async function loadAndTestWasmFromMemory() {
  try {
    console.log("\n开始从内存加载WebAssembly模块...");
    
    // 从Uint8Array编译WebAssembly模块
    const wasmModule = new WebAssembly.Module(wasmCode);
    
    // 实例化WebAssembly模块
    const wasmInstance = new WebAssembly.Instance(wasmModule);
    
    // 获取导出的add函数
    const { add } = wasmInstance.exports as { add: (a: number, b: number) => number };
    
    // 测试add函数
    testAddFunction(add, "内存中的WebAssembly模块add函数");
  } catch (error) {
    console.error("从内存加载或测试WebAssembly时出错:", error);
  }
}

// 从文件系统加载WebAssembly并测试
async function loadAndTestWasmFromFile() {
  try {
    const wasmFilePath = "/opt/supabase/simple_add_module/target/wasm/release/build/simple_add_module.wasm";
    console.log(`\n开始从文件加载WebAssembly模块: ${wasmFilePath}`);
    
    // 从文件读取WebAssembly二进制数据
    const wasmBytes = await Deno.readFile(wasmFilePath);
    
    // 从二进制数据编译WebAssembly模块
    const wasmModule = new WebAssembly.Module(wasmBytes);
    
    // 实例化WebAssembly模块
    const wasmInstance = new WebAssembly.Instance(wasmModule);
    
    // 获取导出的add函数
    const { add } = wasmInstance.exports as { add: (a: number, b: number) => number };
    
    // 测试add函数
    testAddFunction(add, "文件加载的WebAssembly模块add函数");
  } catch (error) {
    console.error("从文件加载或测试WebAssembly时出错:", error);
  }
}

// 执行测试
async function runAllTests() {
  await loadAndTestWasmFromMemory();
  await loadAndTestWasmFromFile();
  console.log("\n所有测试完成");
}

runAllTests();