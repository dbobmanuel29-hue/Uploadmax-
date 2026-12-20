import { Brand } from "@/components/ui";

export default function Loading() {
  return <div className="min-h-screen bg-canvas"><header className="border-b border-border bg-surface"><div className="mx-auto flex h-[72px] max-w-[1220px] items-center px-6"><Brand/></div></header><main className="mx-auto max-w-[1220px] px-6 py-12" aria-label="Loading content"><div className="skeleton h-3 w-28"/><div className="skeleton mt-5 h-9 w-[min(380px,85%)]"/><div className="skeleton mt-3 h-4 w-[min(520px,95%)]"/><div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[1,2,3,4].map(i => <div key={i} className="panel p-5"><div className="skeleton h-4 w-24"/><div className="skeleton mt-7 h-8 w-32"/><div className="skeleton mt-5 h-3 w-40"/></div>)}</div><div className="panel mt-5 p-6"><div className="skeleton h-5 w-44"/><div className="skeleton mt-7 h-[220px] w-full"/></div></main></div>;
}
