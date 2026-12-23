export default function Loading() {
  return (
    <main className="mx-auto max-w-7xl animate-pulse px-6 pb-16">
      <div className="aspect-[16/9] w-full bg-gray-200 md:aspect-[21/9]" />
      <div className="mx-auto mt-10 h-8 w-64 bg-gray-200" />
      <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i}>
            <div className="aspect-[3/4] w-full bg-gray-200" />
            <div className="mt-3 h-4 w-3/4 bg-gray-200" />
            <div className="mt-2 h-4 w-1/3 bg-gray-200" />
          </div>
        ))}
      </div>
    </main>
  );
}