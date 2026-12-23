export default function Loading() {
  return (
    <main className="mx-auto grid max-w-7xl animate-pulse gap-10 px-6 pb-16 md:grid-cols-2 md:gap-16">
      <div className="aspect-[3/4] w-full bg-gray-200" />
      <div className="space-y-4">
        <div className="h-4 w-24 bg-gray-200" />
        <div className="h-10 w-3/4 bg-gray-200" />
        <div className="h-4 w-32 bg-gray-200" />
        <div className="h-8 w-40 bg-gray-200" />
        <div className="h-10 w-full bg-gray-200" />
        <div className="h-11 w-full bg-gray-200" />
      </div>
    </main>
  );
}