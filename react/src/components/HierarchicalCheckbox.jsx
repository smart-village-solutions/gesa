import {useEffect, useState} from "react";
import {Checkbox, FormControlLabel, IconButton} from "@mui/material";
import Circle from '@mui/icons-material/Circle';
import ExpandLess from '@mui/icons-material/ExpandLess';
import ExpandMore from '@mui/icons-material/ExpandMore';

export default function HierarchicalCheckbox({
                                                 parentChecked,
                                                 categoryJSON,
                                                 level,
                                                 selectedCategories,
                                                 setSelectedCategories,
                                                 onlyLeafNodesSelectable = false,
                                                 checkIfParentChecked = true,
                                                 disabledCategory = null,
                                             }) {
    const [checked, setChecked] = useState(false);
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
        if (selectedCategories.includes(allChildrenIds[i])) {
            anyChildChecked = true
            break
        }
    }

    function updateSelectedCategories(newState) {
        // Update State
        if (newState) {
            if(checkIfParentChecked) {
                setSelectedCategories([...selectedCategories, categoryJSON.id, ...allChildrenIds])
            }
            else {
                setSelectedCategories([...selectedCategories, categoryJSON.id])
            }

        } else {
            setSelectedCategories(selectedCategories.filter((id) => !allChildrenIds.includes(id) && id !== categoryJSON.id))
        }
    }

    useEffect(() => {
        checkIfParentChecked && setChecked(parentChecked)
    }, [parentChecked])

    useEffect(() => {
        setChecked(selectedCategories.includes(categoryJSON.id))
    }, [selectedCategories])

    return (
        <div style={{marginLeft: 20 * level + "px"}}>
            <div style={{display: "flex", justifyContent: "start", alignItems: "center"}}>
                {!onlyLeafNodesSelectable &&
                    <FormControlLabel control={<Checkbox checked={checked} />}
                                      label={categoryJSON.name}
                                      disabled={disabledCategory && String(categoryJSON.id) === disabledCategory}
                                      onClick={() => {
                                            if (disabledCategory && String(categoryJSON.id) === disabledCategory) {
                                                return
                                            }
                                            updateSelectedCategories(!checked)
                                            setChecked(!checked)
                                      }}
                    />
                }
                {onlyLeafNodesSelectable ?
                    categoryJSON.children.length === 0 ?
                        <FormControlLabel control={<Checkbox checked={checked} />}
                                          label={categoryJSON.name}
                                          onClick={() => {
                                              if (disabledCategory && String(categoryJSON.id) === disabledCategory) {
                                                  return
                                              }
                                              updateSelectedCategories(!checked)
                                              setChecked(!checked)
                                          }}
                                          disabled={disabledCategory && String(categoryJSON.id) === disabledCategory}
                        />
                        :
                        <div className={" mr-3"}>
                            {categoryJSON.name}
                        </div>
                    :
                    <></>
                }
                {anyChildChecked &&
                    <Circle sx={{fontSize: 13}} style={{color: "#1976d2"}}/>
                }
                {categoryJSON.children.length > 0 && String(categoryJSON.id) !== disabledCategory &&
                    <IconButton aria-label="delete" size="small" onClick={() => setHideChildren(!hideChildren)}>
                        {hideChildren ? <ExpandMore/> : <ExpandLess/>}
                    </IconButton>
                }
            </div>
            {String(categoryJSON.id) !== disabledCategory && categoryJSON.children.map((childCategory) =>
                <div key={childCategory.id} style={{display: hideChildren ? "none" : "inline"}}>
                    <HierarchicalCheckbox
                        level={level + 1}
                        categoryJSON={childCategory}
                        parentChecked={checked}
                        selectedCategories={selectedCategories}
                        setSelectedCategories={setSelectedCategories}
                        onlyLeafNodesSelectable={onlyLeafNodesSelectable}
                        checkIfParentChecked={checkIfParentChecked}
                        disabledCategory={disabledCategory}
                    />
                </div>
            )}
        </div>
    )
}