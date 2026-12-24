import {
  Benchmark,
  BenchmarkBase,
  BenchmarkCompare,
  BenchmarkCopyButton,
  BenchmarkProgress,
  BenchmarkResults,
  BenchmarkRows,
  BenchmarkRunButton,
  BenchmarkStage,
  BenchmarkToolbar,
  BenchmarkViews,
} from "@/components/benchmark/benchmark"
import { BaseSwitch } from "@/components/markdown/base-switch/base-switch"

/** The live benchmark on /getting-started/performance. */
export function BenchmarkPage() {
  return (
    <Benchmark>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <BenchmarkViews />
        <BaseSwitch />
      </div>
      <div className="nt-frame" data-preview-frame>
        <BenchmarkToolbar>
          <BenchmarkRunButton />
          <BenchmarkRows />
          <BenchmarkProgress />
          <BenchmarkBase />
        </BenchmarkToolbar>
        <BenchmarkStage />
        <BenchmarkResults>
          <BenchmarkCopyButton />
        </BenchmarkResults>
        <BenchmarkCompare />
      </div>
    </Benchmark>
  )
}
