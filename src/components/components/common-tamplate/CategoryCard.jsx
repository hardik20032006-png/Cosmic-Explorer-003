import { Link } from "react-router-dom";
import fallbackImage from "../../../assets/hero.png";

export default function CategoryCard({ category }) {
  return (
    <article className="bg-[#0E1A2B] border border-[#6142BF] rounded-2xl overflow-hidden shadow-lg hover:border-purple-400 transition flex flex-col h-full">
      <div className="h-48 bg-[#111827] mx-2 mt-2 rounded-xl overflow-hidden">
        <img
          src={category.image}
          alt={category.title}
          loading="lazy"
          onError={(event) => {
            const img = event.currentTarget;
            if (img.getAttribute("src") !== fallbackImage) {
              img.src = fallbackImage;
            }
          }}
          className="w-full h-full object-cover"
        />
      </div>

      <div className="p-5 flex flex-col flex-1">
        <h2 className="text-xl font-semibold text-white">
          {category.title}
        </h2>

        <p className="text-gray-300 mt-3 leading-relaxed flex-1">
          {category.shortDescription}
        </p>

        <Link
          to={category.path}
          aria-label={`View ${category.title} articles`}
          className="inline-block self-start mt-auto pt-5"
        >
          <span className="inline-block rounded-lg bg-[#6142BF] px-4 py-2 text-white hover:bg-purple-500 transition">
            Articles
          </span>
        </Link>
      </div>
    </article>
  );
}