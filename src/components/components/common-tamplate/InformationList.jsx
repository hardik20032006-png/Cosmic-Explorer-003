
import { Link } from "react-router-dom";
import InformationCard from "./InformationCard";

export default function InformationList({
  title,
  items,
  basePath,
  titleKey = "title",
  dateKey = "date",
}) {
  return (
    <section className="px-6 md:px-8 pt-4 pb-8">

      {/* BACK TO SPACE KNOWLEDGE */}

      <Link
        to="/knowledge"
        className="inline-flex items-center gap-2 mb-5 text-purple-300 hover:text-white transition-colors duration-200"
      >
        <span aria-hidden="true">←</span>
        <span>Back to Space Knowledge</span>
      </Link>

      {/* PAGE TITLE */}

      <h1 className="text-3xl font-bold text-white mb-8">
        {title}
      </h1>

      {/* ARTICLE CARDS */}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">

        {items.map((item) => (
          <InformationCard
            key={item.id}
            item={item}
            basePath={basePath}
            titleKey={titleKey}
            dateKey={dateKey}
          />
        ))}

      </div>

    </section>
  );
}
