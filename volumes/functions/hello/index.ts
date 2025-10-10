// Supabase Edge Function: MoonBit WASM Add API
// 调用 MoonBit 编译的 WASM 模块中的 add 函数

let cachedInstance: WebAssembly.Instance | null = null
let cachedAdd: ((a: number, b: number) => number) | null = null

// 调试函数：检查当前目录和文件
async function debugFileSystem() {
  try {
    console.log("Current working directory:", Deno.cwd())
    
    // 列出当前目录的文件
    for await (const dirEntry of Deno.readDir(".")) {
      console.log("File in current directory:", dirEntry.name, dirEntry.isFile ? "(file)" : "(directory)")
    }
    
    // 检查上级目录
    try {
      for await (const dirEntry of Deno.readDir("..")) {
        console.log("File in parent directory:", dirEntry.name, dirEntry.isFile ? "(file)" : "(directory)")
      }
    } catch (e) {
      console.log("Cannot read parent directory:", (e as Error).message)
    }
  } catch (error) {
    console.log("Debug filesystem error:", (error as Error).message)
  }
}

async function getAdd(_baseUrl: URL): Promise<(a: number, b: number) => number> {
  if (cachedAdd) return cachedAdd
  if (!cachedInstance) {
    // 可选：调试文件系统（Edge 环境通常不支持本地文件读）
    // await debugFileSystem()

    try {
      // const wasmCode = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 7, 1, 96, 2, 127, 127, 1, 127, 2, 1, 0, 3, 2, 1, 0, 4, 5, 1, 112, 1, 0, 0, 5, 3, 1, 0, 1, 6, 1, 0, 7, 7, 1, 3, 97, 100, 100, 0, 0, 9, 6, 1, 0, 65, 0, 11, 0, 12, 1, 0, 10, 9, 1, 7, 0, 32, 0, 32, 1, 106, 11, 11, 1, 0]);
      const wasmCode = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 7, 1, 96, 2, 127, 127, 1, 127, 2, 1, 0, 3, 2, 1, 0, 4, 1, 0, 5, 3, 1, 0, 1, 6, 1, 0, 7, 7, 1, 3, 97, 100, 100, 0, 0, 9, 1, 0, 12, 1, 0, 10, 9, 1, 7, 0, 32, 0, 32, 1, 106, 11, 11, 1, 0]);
      const { instance } = await WebAssembly.instantiate(wasmCode)
      let instanceRef: WebAssembly.Instance = instance
      
      // 实例化成功
      cachedInstance = instanceRef
      
      // 调试：打印所有导出
      const exports = Object.keys(instanceRef.exports)
      console.log("MoonBit WASM exports:", exports)
      
      const exp = (cachedInstance!.exports as Record<string, unknown>)["add"]
      if (typeof exp !== "function") {
        throw new Error(`WASM export 'add' not found or not a function. Available exports: ${exports.join(', ')}`)
      }
      cachedAdd = exp as (a: number, b: number) => number
      console.log("MoonBit WASM add function loaded successfully")
    } catch (error) {
      console.error("MoonBit WASM loading error:", error)
      throw error
    }
  }
  return cachedAdd!
}

function parseNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return Math.trunc(v)
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v)
    if (Number.isFinite(n)) return Math.trunc(n)
  }
  return null
}

Deno.serve(async (req) => {
  // 设置 CORS 头
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  }

  // 处理 OPTIONS 请求（CORS 预检）
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    let a: number | null = parseNumber(url.searchParams.get("a"))
    let b: number | null = parseNumber(url.searchParams.get("b"))

    // 如果 URL 参数中没有找到，尝试从请求体获取
    if (a === null || b === null) {
      const ct = req.headers.get("content-type") || ""
      if (ct.includes("application/json")) {
        const body = await req.json().catch(() => ({})) as Record<string, unknown>
        if (a === null) a = parseNumber(body["a"])
        if (b === null) b = parseNumber(body["b"])
      }
    }

    // 验证参数
    if (a === null || b === null) {
      return new Response(
        JSON.stringify({ 
          error: "Missing or invalid parameters",
          message: "Both 'a' and 'b' parameters are required and must be valid numbers",
          received: { a, b }
        }), 
        { 
          status: 400, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      )
    }

    // 检查整数范围（WASM 通常使用 32 位整数）
    if (a < -2147483648 || a > 2147483647 || b < -2147483648 || b > 2147483647) {
      return new Response(
        JSON.stringify({ 
          error: "Parameter out of range",
          message: "Parameters must be within 32-bit integer range (-2147483648 to 2147483647)",
          received: { a, b }
        }), 
        { 
          status: 400, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      )
    }

    // 获取 WASM add 函数并调用（将请求 URL 作为静态文件的基准）
    const add = await getAdd(new URL(req.url))
    const result = add(a, b)
    
    // 返回结果
    const response = {
      success: true,
      result: result,
      operation: 'add',
      operands: { a, b },
      timestamp: new Date().toISOString(),
      source: 'MoonBit WASM'
    }

    return new Response(
      JSON.stringify(response), 
      { 
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    )
  } catch (e) {
    console.error('API Error:', e)
    
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error',
        message: (e as Error).message,
        timestamp: new Date().toISOString()
      }), 
      { 
        status: 500, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    )
  }
})

// API 使用示例:
// 
// GET 请求:
// curl 'http://localhost:<KONG_HTTP_PORT>/functions/v1/hello?a=5&b=3' \
//   --header 'Authorization: Bearer <anon/service_role API key>'
//
// POST 请求:
// curl 'http://localhost:<KONG_HTTP_PORT>/functions/v1/hello' \
//   --header 'Authorization: Bearer <anon/service_role API key>' \
//   --header 'Content-Type: application/json' \
//   --data '{"a": 5, "b": 3}'
//
// 响应格式:
// {
//   "success": true,
//   "result": 8,
//   "operation": "add",
//   "operands": { "a": 5, "b": 3 },
//   "timestamp": "2024-01-01T00:00:00.000Z",
//   "source": "MoonBit WASM"
// }
