import PropTypes from "prop-types";

export default function CategoryCard({name, url}) {
    return (
        <a style={{ hyphens: "auto"}}
           className={"p-3 h-28 flex justify-center items-center text-white text-center bg-hvl_light_blue"}
           href={url}
        >
            {name}
        </a>
    )
}

CategoryCard.propTypes = {
    name: PropTypes.string,
    url: PropTypes.string
};