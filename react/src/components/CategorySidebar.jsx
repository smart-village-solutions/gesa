import {HVL_DARK_BLUE, sortByName} from "../utils.jsx";
import {useEffect, useState} from "react";
import PropTypes from "prop-types";
import Api from "../Api.js";

function RecursiveCategoryDisplay({category, level}) {
    return (
        <div style={{marginLeft: (level * 15).toString() + "px"}} className={"text-black"} >
            <hr style={{borderColor: "white", borderWidth: "1px"}}/>
            <div className={"border-l-4 border-hvl_dark_blue pb-1 pt-1 " + (category.selected ? "bg-hvl_light_blue text-white" : level === 0 ? "bg-slate-100" : "bg-slate-200") }>
                <div className={"ml-2"}>
                    <a
                       href={"/kategorie/"+category.url}
                       style={{minWidth: "100%", hyphens: "auto"}}>
                        {category.selected ? <b>{category.name}</b> : category.name}
                    </a>
                </div>
            </div>
            <hr style={{borderColor: "white"}}/>
            <div>
                {category.children && category.children.length > 0 && category.children.sort(sortByName).map((child) => {
                    return <RecursiveCategoryDisplay level={level+1} key={child.id} category={child}/>
                })}
            </div>
        </div>
    )
}

export default function CategorySidebar({url_path}) {
    const [categoryTree, setCategoryTree] = useState(null);

    useEffect(() => {
        Api.getCategorySidebarTree(url_path).then((tree) => {
            setCategoryTree(tree);
        })
    }, []);

    if(!categoryTree) {
        return <div></div>
    }

    return (
        <div className={"ml-4 noprint"} style={{maxWidth: "16vw"}}>
            <div className={" p-3 w-100 font-bold  text-white"} style={{backgroundColor: HVL_DARK_BLUE}}>
                {categoryTree.name}
            </div>
            <div>
                {categoryTree.children && categoryTree.children.length > 0 && categoryTree["children"].sort(sortByName).map((child) => {
                    return <RecursiveCategoryDisplay key={child.id} level={0} category={child}/>;
                })}
            </div>
        </div>
    )
}

CategorySidebar.propTypes = {
    categorySlug: PropTypes.string
}