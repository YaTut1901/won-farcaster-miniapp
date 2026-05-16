import { useState, useEffect } from "react";
import { mapName } from "../../lib/gridMapping";
import Map from "./Map";
import Interface from "./Interface";
import LoadingScreen from "./LoadingScreen";
import GameGuide from "./GameGuide";
import { SafeAreaInsets } from "./Map";
import { getItem, setItem } from "../../lib/localStorage";

const HAS_SEEN_GUIDE_KEY = "hasSeenGuide";

interface ActivityProps {
    safeAreaInsets?: SafeAreaInsets | undefined;
}

export default function Activity( { safeAreaInsets }: ActivityProps) {
    const [isMapReady, setIsMapReady] = useState(false);
    const [showGuide, setShowGuide] = useState(false);
    const [guideChecked, setGuideChecked] = useState(false);
    const handleMapReady = () => setIsMapReady(true);

    useEffect(() => {
        const seen = getItem<boolean>(HAS_SEEN_GUIDE_KEY);
        if (!seen) {
            setShowGuide(true);
        }
        setGuideChecked(true);
    }, []);

    const handleGuideComplete = () => {
        setItem(HAS_SEEN_GUIDE_KEY, true);
        setShowGuide(false);
    };

    return (
        <>
            {showGuide && guideChecked && <GameGuide onComplete={handleGuideComplete} />}
            <LoadingScreen isVisible={!isMapReady && !showGuide} />
            <div style={{ visibility: isMapReady && !showGuide ? "visible" : "hidden" }}>
                <Map safeAreaInsets={safeAreaInsets} onReady={handleMapReady} />
                <Interface mapName={mapName} />
            </div>
        </>
    );
}