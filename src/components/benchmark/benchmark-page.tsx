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
  type OtherFramework,
} from "@/components/benchmark/benchmark"
import { BaseSwitch } from "@/components/markdown/base-switch/base-switch"

/** The same on the Vue and Svelte docs. They have one base, so none to pick. */
export function FrameworkBenchmarkPage({
  framework,
}: {
  framework: OtherFramework
}) {
  return (
    <Benchmark framework={framework}>
      <div className="mb-3">
        <BenchmarkViews />
      </div>
      <div className="nt-frame" data-preview-frame>
        <BenchmarkToolbar>
          <BenchmarkRunButton />
          <BenchmarkRows />
          <BenchmarkProgress />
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
