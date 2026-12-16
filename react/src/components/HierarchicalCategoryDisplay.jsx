import {useEffect, useState} from "react";
import {IconButton} from "@mui/material";
import Edit from '@mui/icons-material/Edit';
import ExpandLess from '@mui/icons-material/ExpandLess';
import ExpandMore from '@mui/icons-material/ExpandMore';
import {sortByName} from "../utils.jsx";

export default function HierarchicalCategoryDisplay({
                                                 categoryJSON,
                                                 level,
                                                 expandAll= false
                                             }) {
    const [hideChildren, setHideChildren] = useState(true);

    useEffect(() => {
        if(categoryJSON.offers.length === 0) {
            setHideChildren(!expandAll)
        }
    }, [expandAll]);

    // Find all children by tree traversal
    let allChildrenIds = []
    let leftToVisit = [...categoryJSON.children]
    while (leftToVisit.length > 0) {
        let category = leftToVisit.pop();
        allChildrenIds.push(category.id)
        category.children.forEach((child) => {
            if (!allChildrenIds.includes(child.id)) {
                leftToVisit.push(child)
            }
        })
    }

    return (
        <div style={{marginLeft: 20 * level + "px"}}>
            <div style={{display: "flex", justifyContent: "start", alignItems: "center"}}>
                <p>
                    {categoryJSON.name}
                </p>
                {categoryJSON.children.length === 0 &&
                    <p className={"" + categoryJSON.offers.length > 0 ? "text-green-500" : "text-red-500"}>
                        &nbsp;{"("+categoryJSON.offers.length + ")"}
                    </p>
                }
                <IconButton style={{marginLeft:"5px"}} aria-label="delete" size="small" onClick={() => window.location.href = "/admin/edit-category/"+categoryJSON.id}>
                    <Edit />
                </IconButton>
                {(categoryJSON.children.length > 0 || categoryJSON.offers.length > 0) &&
                    <IconButton aria-label="delete" size="small" onClick={() => setHideChildren(!hideChildren)}>
                        {hideChildren ? <ExpandMore/> : <ExpandLess/>}
                    </IconButton>
                }
            </div>
            {categoryJSON.children.sort(sortByName).map((childCategory) =>
                <div key={childCategory.id} style={{display: hideChildren ? "none" : "inline"}}>
                    <HierarchicalCategoryDisplay
                        level={level + 1}
                        categoryJSON={childCategory}
                        expandAll={expandAll}
                    />
                </div>
            )}
            {categoryJSON.offers.map((offer) =>
                <div  key={offer.id}>
                    <a href={"/admin/edit-offer/"+offer.id} style={{marginLeft: 20, display: hideChildren && "none"}}>
                        {offer.name}
                    </a>
                </div>
            )}
        </div>
    )
}