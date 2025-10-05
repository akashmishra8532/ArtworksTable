import { useEffect, useState, useRef } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";
import { OverlayPanel } from "primereact/overlaypanel";
import { InputNumber } from "primereact/inputnumber";
import "primereact/resources/themes/lara-light-blue/theme.css";
import "primereact/resources/primereact.min.css";
import "primeicons/primeicons.css";

type Artwork = {
    id: number;
    title: string;
    place_of_origin: string;
    artist_display: string;
    inscriptions: string;
    date_start: number;
    date_end: number;
};

type SelectionMap = Record<number, Artwork>;

export default function ArtworksTable() {
    const [rows, setRows] = useState<Artwork[]>([]);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);

    const [selectedMap, setSelectedMap] = useState<SelectionMap>({});
    const [deselectedIds, setDeselectedIds] = useState<Set<number>>(new Set());

    const op = useRef<OverlayPanel>(null);
    const [rowsToSelect, setRowsToSelect] = useState<number | null>(null);

    const rowsPerPage = 12;

    // --- Data Fetching ---
    useEffect(() => {
        setLoading(true);
        fetch(
            `https://api.artic.edu/api/v1/artworks?page=${page}&limit=${rowsPerPage}`
        )
            .then((res) => res.json())
            .then((data) => {
                setRows(
                    data.data.map((item: any) => ({
                        id: item.id,
                        title: item.title,
                        place_of_origin: item.place_of_origin,
                        artist_display: item.artist_display,
                        inscriptions: item.inscriptions,
                        date_start: item.date_start,
                        date_end: item.date_end,
                    }))
                );
                setTotal(data.pagination.total);
            })
            .finally(() => setLoading(false));
    }, [page]);

    // --- Selection Logic ---
    const selectedThisPage = rows.filter(
        (r) => selectedMap[r.id] && !deselectedIds.has(r.id)
    );

    const onSelectionChange = (selected: Artwork[]) => {
        const newlySelectedIds = new Set(selected.map((r) => r.id));

        setSelectedMap((prevSelected) => {
            const updatedSelectedMap = { ...prevSelected };
            const currentRowsIds = new Set(rows.map((r) => r.id));

            setDeselectedIds((prevDeselected) => {
                const updatedDeselectedIds = new Set(prevDeselected);

                rows.forEach((r) => {
                    const isCurrentlyChecked = newlySelectedIds.has(r.id);
                    const wasPreviouslySelected = prevSelected[r.id];

                    if (isCurrentlyChecked) {
                        updatedSelectedMap[r.id] = r;
                        updatedDeselectedIds.delete(r.id);
                    } else if (wasPreviouslySelected && currentRowsIds.has(r.id)) {
                        updatedDeselectedIds.add(r.id);
                    }
                });

                return updatedDeselectedIds;
            });

            return updatedSelectedMap;
        });
    };

    // --- Custom Header Template with Checkbox + Dropdown ---
    const headerCheckboxTemplate = (options: any) => {
        return (
            <div className="flex justify-between items-center w-full">
                {options.checkboxElement}
                <Button
                    type="button"
                    icon="pi pi-chevron-down"
                    onClick={(e) => op.current?.toggle(e)}
                    className="p-button-text p-0 p-button-sm ml-auto"
                    tooltip="Select N Rows"
                    tooltipOptions={{ position: "top" }}
                />
            </div>
        );
    };

    // --- "Select N" Feature Logic ---
    const handleSelectNRows = async () => {
        if (!rowsToSelect || rowsToSelect < 1) return;

        const totalNeeded = rowsToSelect;
        let collected: Artwork[] = [];

        let currentPage = 1;

        while (collected.length < totalNeeded && currentPage <= Math.ceil(total / rowsPerPage)) {
            const res = await fetch(
                `https://api.artic.edu/api/v1/artworks?page=${currentPage}&limit=${rowsPerPage}`
            );
            const data = await res.json();
            const batch = data.data.map((item: any) => ({
                id: item.id,
                title: item.title,
                place_of_origin: item.place_of_origin,
                artist_display: item.artist_display,
                inscriptions: item.inscriptions,
                date_start: item.date_start,
                date_end: item.date_end,
            }));

            for (let r of batch) {
                if (collected.length < totalNeeded) {
                    collected.push(r);
                }
            }

            currentPage++;
        }

        setSelectedMap((prevSelected) => {
            const updated = { ...prevSelected };
            setDeselectedIds((prevDeselected) => {
                const updatedDeselected = new Set(prevDeselected);
                collected.forEach((row) => {
                    updated[row.id] = row;
                    updatedDeselected.delete(row.id);
                });
                return updatedDeselected;
            });
            return updated;
        });

        op.current?.hide();
        setRowsToSelect(null);
    };


    const onPageChange = (e: any) => {
        setPage(e.page + 1);
    };

    return (
        <div className="p-5">
            <h2>Artworks</h2>

            {/* OverlayPanel for Select N Rows */}
            <OverlayPanel ref={op} showCloseIcon className="!left-auto !right-0">
                <div className="p-4 flex flex-col gap-3 w-60">
                    <p className="font-semibold text-sm text-gray-700">
                        Select number of rows:
                    </p>
                    <div className="flex gap-2">
                        <InputNumber
                            value={rowsToSelect}
                            onValueChange={(e) => setRowsToSelect(e.value ?? null)}
                            mode="decimal"
                            min={1}
                            max={total}
                            placeholder="Count"
                            className="w-full"
                        />
                        <Button
                            label="Apply now"
                            icon="pi pi-check"
                            className="p-button-success p-button-rounded p-button-sm px-3 py-2 font-medium shadow-md hover:shadow-lg transition-all duration-200"
                            onClick={handleSelectNRows}
                            disabled={!rowsToSelect || rowsToSelect < 1}
                        />
                    </div>
                </div>
            </OverlayPanel>

            <DataTable
                value={rows}
                dataKey="id"
                loading={loading}
                paginator
                rows={rowsPerPage}
                totalRecords={total}
                first={(page - 1) * rowsPerPage}
                onPage={onPageChange}
                selection={selectedThisPage}
                onSelectionChange={(e) => onSelectionChange(e.value)}
                lazy
                selectionMode="multiple"
            >
                <Column
                    selectionMode="multiple"
                    headerStyle={{ width: "5rem" }}
                    header={headerCheckboxTemplate}
                />
                <Column field="title" header="Title" />
                <Column field="place_of_origin" header="Origin" />
                <Column field="artist_display" header="Artist" />
                <Column field="inscriptions" header="Inscriptions" />
                <Column field="date_start" header="Start" />
                <Column field="date_end" header="End" />
            </DataTable>

            <div style={{ marginTop: 20 }}>
                <h3>
                    Selected Rows ({Object.values(selectedMap).length - deselectedIds.size}{" "}
                    total)
                </h3>
                {Object.values(selectedMap).length === 0 && <p>No rows selected</p>}
                <ul>
                    {Object.values(selectedMap)
                        .filter((row) => !deselectedIds.has(row.id))
                        .map((row) => (
                            <li key={row.id}>
                                {row.title} ({row.artist_display})
                            </li>
                        ))}
                </ul>
            </div>
        </div>
    );
}
