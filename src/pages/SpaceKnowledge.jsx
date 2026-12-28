import CategoryCard from "../components/components/common-tamplate/CategoryCard";
import { knowledgeCategories } from "../data/knowledgeCategories";

export default function SpaceKnowledge() {
  return (
    <div className="px-6 md:px-8 pt-4 pb-8">
      <h1 className="text-3xl font-bold text-white mb-8">
        Space Knowledge
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {knowledgeCategories.map((category) => (
          <CategoryCard
            key={category.path}
            category={category}
          />
        ))}
      </div>
    </div>
  );
}