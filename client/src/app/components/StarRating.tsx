export default function StarRating({
  rating,
  reviewCount,
}: {
  rating: number;
  reviewCount: number;
}) {
  const filled = Math.round(rating);

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-orange-500" aria-label={`${rating} out of 5 stars`}>
        {"★".repeat(filled)}
        {"☆".repeat(5 - filled)}
      </span>
      <span className="text-gray-500">({reviewCount})</span>
    </div>
  );
}