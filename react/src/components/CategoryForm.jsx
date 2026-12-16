import {Button, debounce, TextField} from "@mui/material";
import HierarchicalCheckbox from "./HierarchicalCheckbox.jsx";
import {useEffect, useState} from "react";
import Api from "../Api.js";

export default function CategoryForm({
                                         handleSubmit,
                                         name, setName,
                                         description, setDescription,
                                         parentCategories, setParentCategories,
                                         submitText, editedCategoryId = null
                                     }) {
    const [categories, setCategories] = useState(null)

    useEffect(() => {
        Api.getCategoryTree().then((categories) => setCategories(categories))
    }, [])

    // TODO: Must be debounced to not cause pain
    // TOOO: probably more likely to use useMemo for the hierarchical thing which causes a lot of render things

    return (
        <form onSubmit={handleSubmit}>
            <div className={"text-lg mt-4"}>Basisinformationen</div>
            <div className={"mt-3"}>
                <TextField
                    fullWidth
                    id="name-input"
                    label="Name"
                    variant="outlined"
                    required
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                />
            </div>
            <div className={"mt-3"}>
                <TextField
                    fullWidth
                    id="description-input"
                    label="Beschreibung"
                    variant="outlined"
                    value={description}
                    onChange={(event) => debounce(setDescription(event.target.value), 1000)}
                />
            </div>
            <div className={"text-lg mt-4"}>Übergeordnete Kategorie</div>
            <div>
                {categories && categories.map((category) =>
                    <HierarchicalCheckbox
                        level={0}
                        key={category.id}
                        categoryJSON={category}
                        parentChecked={false}
                        selectedCategories={parentCategories}
                        setSelectedCategories={setParentCategories}
                        checkIfParentChecked={false}
                        disabledCategory={editedCategoryId}
                    />
                )}
            </div>
            <div className={"mt-4"}>
                <Button type="submit" variant="outlined">{submitText}</Button>
                {editedCategoryId &&
                    <Button
                        variant="outlined"
                        color={"error"}
                        style={{marginLeft: "10px"}}
                        onClick={async () => {
                            await Api.deleteCategory(editedCategoryId)
                            window.location.href = "/admin/all-categories"
                        }}
                    >
                        Kategorie löschen
                    </Button>
                }
            </div>
        </form>
    )
}