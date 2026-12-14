import client from "prom-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";


const g = globalThis as unknown as { metricsStarted?: boolean }
if(!g.metricsStarted){
    client.collectDefaultMetrics(); // cpu, memory, event loop, ----
    g.metricsStarted = true;
}

export async function GET() {
    return new Response(await client.register.metrics(),{
          headers : {
            "content-type": client.register.contentType
        }
    })
}