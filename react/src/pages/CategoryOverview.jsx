import Api from "../Api.js";
import {useEffect, useState} from "react";
import HierarchicalCategoryDisplay from "../components/HierarchicalCategoryDisplay.jsx";
import {sortByName} from "../utils.jsx";
import {Button} from "@mui/material";

export default function CategoryOverview() {
    const [categories, setCategories] = useState(null);
    const [expandAll, setExpandAll] = useState(false);

    useEffect(() => {
        Api.getCategoryTreeWithOffers().then((categories) => setCategories(categories))
    }, [])

    if(!categories) {
        return <div></div>
    }

    const downloadExcelFile = async () => {
        try {
            let headers = new Headers({
                Authorization: "Bearer " + Api.getToken(),
            })
            const response = await fetch(Api.hostname + '/export-offers', {
                method: 'GET', headers: headers
            });

            if (!response.ok) {
                throw new Error('Network response was not ok');
            }

            // Convert the response into a Blob
            const blob = await response.blob();

            // Create a URL for the Blob
            const url = window.URL.createObjectURL(blob);

            // Create a link element
            const link = document.createElement('a');
            link.href = url;

            // Set the file name for the download
            link.setAttribute('download', 'GESA_Angebote.xlsx');

            // Append the link to the document body and trigger the download
            document.body.appendChild(link);
            link.click();

            // Clean up the URL object
            window.URL.revokeObjectURL(url);
            document.body.removeChild(link);
        } catch (error) {
            console.error('Error downloading the file:', error);
        }
    };

    return(
        <div style={{textAlign: "left"}}>
            <div className={"text-2xl"}>
                Inhalte Anpassen
            </div>
            <div className={"mt-3"}>
                Hier können Sie alle Kategorien & Angebote einsehen und bearbeiten.
            </div>
            <div className={"mt-3"}>
                {categories && categories.sort(sortByName).map((category) =>
                    <HierarchicalCategoryDisplay
                        level={0}
                        key={category.id}
                        categoryJSON={category}
                        expandAll={expandAll}
                    />
                )}
            </div>
            <div className={"flex mt-2"}>
                <div>
                    <Button variant={"outlined"} onClick={() => setExpandAll(true)}>
                        Alle ausklappen
                    </Button>
                </div>
                <div className={"ml-2"}>
                    <Button variant={"outlined"} onClick={() => setExpandAll(false)}>
                        Alle einklappen
                    </Button>
                </div>
                <div className={"ml-2"}>
                    <Button variant={"outlined"} onClick={() => downloadExcelFile()}>
                        Angebote Exportieren
                    </Button>
                </div>
            </div>
        </div>
    )
}