import {useState} from "react";
import {FormControlLabel, IconButton, Radio} from "@mui/material";
import Circle from '@mui/icons-material/Circle';
import ExpandLess from '@mui/icons-material/ExpandLess';
import ExpandMore from '@mui/icons-material/ExpandMore';

export default function HierarchicalRadioButton({
                                                 categoryJSON,
                                                 level,
                                                 selectedCategory
                                             }) {
    const [hideChildren, setHideChildren] = useState(true);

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

    // See if any children is checked
    let anyChildChecked = false
    for (let i = 0; i < allChildrenIds.length; i++) {
        if (selectedCategory === allChildrenIds[i].toString()) {
            anyChildChecked = true
            break
        }
    }

    return (
        <div style={{marginLeft: 20 * level + "px"}}>
            <div style={{display: "flex", justifyContent: "start", alignItems: "center"}}>
                <FormControlLabel control={<Radio />} value={categoryJSON.id} label={categoryJSON.name}/>
                {anyChildChecked &&
                    <Circle sx={{fontSize: 13}} style={{color: "#1976d2"}}/>
                }
                {categoryJSON.children.length > 0 &&
                    <IconButton aria-label="delete" size="small" onClick={() => setHideChildren(!hideChildren)}>
                        {hideChildren ? <ExpandMore/> : <ExpandLess/>}
                    </IconButton>
                }
            </div>
            {categoryJSON.children.map((childCategory) =>
                <div style={{display: hideChildren ? "none" : "inline"}}>
                    <HierarchicalRadioButton
                        level={level + 1}
                        key={childCategory.id}
                        categoryJSON={childCategory}
                        selectedCategory={selectedCategory}
                    />
                </div>
            )}
        </div>
    )
}