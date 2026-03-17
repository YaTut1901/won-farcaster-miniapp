import { useState } from "react";
import { mapName } from "../../lib/gridMapping";
import Map from "./Map";
import Interface from "./Interface";
import LoadingScreen from "./LoadingScreen";
import { SafeAreaInsets } from "./Map";

interface ActivityProps {
    safeAreaInsets?: SafeAreaInsets | undefined;
}

export default function Activity( { safeAreaInsets }: ActivityProps) {
    const [isMapReady, setIsMapReady] = useState(false);
    const handleMapReady = () => setIsMapReady(true);

    return (
        <>
            <LoadingScreen isVisible={!isMapReady} />
            <div style={{ visibility: isMapReady ? "visible" : "hidden" }}>
                <Map safeAreaInsets={safeAreaInsets} onReady={handleMapReady} />
                <Interface mapName={mapName} />
            </div>
        </>
    );
}