import { useEffect, useState, useCallback } from "react";
import { useChainId, useSwitchChain, useAccount, useConnect } from "wagmi";
import { foundry } from "viem/chains";

interface HomeProps {
    handleAirdropClick: () => void;
}

const APP_CHAIN_ID = Number(process.env.NEXT_PUBLIC_APP_CHAIN_ID);
const IS_FOUNDRY_CHAIN = APP_CHAIN_ID === foundry.id;

export default function Home({ handleAirdropClick }: HomeProps) {
    const [isLoaded, setIsLoaded] = useState(false);
    const [isSwitching, setIsSwitching] = useState(false);

    const { switchChainAsync } = useSwitchChain();
    const { isConnected, chainId: accountChainId, connector: accountConnector } = useAccount();
    const { connectAsync, connectors } = useConnect();

    const handleButtonClick = useCallback(async () => {
        setIsSwitching(true);

        const connectorIndex = IS_FOUNDRY_CHAIN ? 2 : 0;

        try {
            // If not connected, connect with appropriate wallet
            if (!isConnected) {
                await connectAsync({
                    connector: connectors[connectorIndex],
                    chainId: APP_CHAIN_ID
                });
            }

            // If local development and connected not to metamask (id = 2) then connect
            if (IS_FOUNDRY_CHAIN && accountConnector?.id !== connectors[connectorIndex]?.id) {
                await connectAsync({
                    connector: connectors[connectorIndex],
                    chainId: APP_CHAIN_ID
                });
            }

            // If chain is not the correct one, switch to the correct one
            if (accountChainId && accountChainId !== APP_CHAIN_ID) {
                await switchChainAsync({ chainId: APP_CHAIN_ID });
            }
        } catch (err: any) {
            // Ignore "already connected" errors — just proceed
            if (!err?.message?.includes("already connected") && !err?.message?.includes("ConnectorAlreadyConnectedError")) {
                console.error("Wallet connection error:", err);
                setIsSwitching(false);
                return;
            }
        }

        setIsSwitching(false);
        // Chain is correct, proceed with airdrop
        handleAirdropClick();
    }, [isConnected, accountChainId, accountConnector, connectors, connectAsync, switchChainAsync, handleAirdropClick]);

    useEffect(() => {
        const imageSources = [
            "/loading_screen/bg.webp",
            "/loading_screen/logo_350.webp",
            "/loading_screen/button_frame/btn_var_1-border(1).png",
            "/loading_screen/button_frame/btn_var_1-border(5).png",
            "/loading_screen/button_frame/btn_var_1-border(4).png",
            "/loading_screen/button_frame/btn_var_1-border(2).png",
            "/loading_screen/button_frame/btn_var_1-border(3).png",
            "/loading_screen/clouds3_w1800.webp",
            "/loading_screen/clouds2_w2250.webp",
            "/loading_screen/clouds1_w1800.webp",
            "/loading_screen/templar_w350.webp",
            "/loading_screen/templarhand_w350.webp",
            "/loading_screen/merc_w500.webp",
            "/loading_screen/merchand_w350.webp",
        ];

        // Load fonts
        const fontPromises = [
            document.fonts.load("1em IMFell"),
        ];

        // Load images
        const imagePromises = imageSources.map((src) => {
            return new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = resolve;
                img.onerror = reject;
                img.src = src;
            });
        });

        // Wait for all resources to load
        Promise.all([...imagePromises, ...fontPromises])
            .then(() => {
                setIsLoaded(true);
            })
            .catch((error) => {
                console.error("Error loading resources:", error);
                // Still show content even if some resources fail
                setIsLoaded(true);
            });
    }, []);

    if (!isLoaded) {
        return (
            <div className="fixed top-0 left-0 w-full h-full bg-black" />
        );
    }

    return (
        <div className="realtive fixed top-0 left-0 w-full h-full">
            <img
                src="/loading_screen/bg.webp"
                className="w-full h-full object-cover object-center"
                fetchPriority="high"
                decoding="sync"
            />

            <img
                src="/loading_screen/logo_350.webp"
                className="absolute top-[25vh] left-1/2 -translate-x-1/2 -translate-y-1/2"
                fetchPriority="high"
                decoding="sync"
            />

            <div className="absolute flex items-center justify-center bottom-[20vh] left-1/2 -translate-x-1/2 z-50 -translate-y-1/2 flex gap-4 flex-col">
                <button
                    className="relative px-10 py-2 font-imfell text-2xl bg-[#28120f] group disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={handleButtonClick}
                    disabled={isSwitching}
                >
                    <span className="absolute inset-0 bg-[radial-gradient(circle_at_bottom,_#7b2327,_transparent)] opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-1"></span>
                    <img src="/loading_screen/button_frame/btn_var_1-border(1).png" className="absolute top-0 left-0 w-full h-1" fetchPriority="high" decoding="sync" />
                    <img src="/loading_screen/button_frame/btn_var_1-border(1).png" className="absolute bottom-0 left-0 w-full h-1" fetchPriority="high" decoding="sync" />
                    <img src="/loading_screen/button_frame/btn_var_1-border(5).png" className="absolute top-0 left-0 w-1 h-full" fetchPriority="high" decoding="sync" />
                    <img src="/loading_screen/button_frame/btn_var_1-border(5).png" className="absolute bottom-0 right-0 w-1 h-full" fetchPriority="high" decoding="sync" />
                    <img src="/loading_screen/button_frame/btn_var_1-border(4).png" className="absolute -top-[6px] -left-1 w-5 h-5" fetchPriority="high" decoding="sync" />
                    <img src="/loading_screen/button_frame/btn_var_1-border(4).png" className="absolute -bottom-[6px] -left-1 w-4 h-4 rotate-[-90deg]" fetchPriority="high" decoding="sync" />
                    <img src="/loading_screen/button_frame/btn_var_1-border(4).png" className="absolute -bottom-[5px] -right-[3px] w-4 h-4 rotate-[180deg]" fetchPriority="high" decoding="sync" />
                    <img src="/loading_screen/button_frame/btn_var_1-border(4).png" className="absolute -top-1 -right-[5px] w-4 h-4 rotate-[90deg]" fetchPriority="high" decoding="sync" />
                    <img src="/loading_screen/button_frame/btn_var_1-border(2).png" className="absolute -top-[6px] left-1/2 -translate-x-1/2 w-10 h-4" fetchPriority="high" decoding="sync" />
                    <img src="/loading_screen/button_frame/btn_var_1-border(3).png" className="absolute -bottom-[9px] left-1/2 -translate-x-1/2 w-10 h-4" fetchPriority="high" decoding="sync" />
                    <span className="relative z-10">
                        Airdrop
                    </span>
                </button>
                <a
                    href="https://won.onl/WON_WP.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative text-2xl font-imfell text-white overflow-hidden group"
                >
                    Whitepaper
                    <span className="absolute inset-0 w-full h-full opacity-0 group-hover:opacity-100 pointer-events-none">
                        <span className="absolute top-1/2 left-0 w-full h-0.5 bg-white/60 blur-sm"></span>
                    </span>
                </a>
            </div>

            <div className="absolute top-0 left-0 w-full overflow-hidden opacity-40">
                <div className="flex w-max animate-clouds-fast">
                    <img src="/loading_screen/clouds3_w1800.webp" className="h-[33vh] w-auto shrink-0" fetchPriority="high" decoding="sync" />
                    <img src="/loading_screen/clouds3_w1800.webp" className="h-[33vh] w-auto shrink-0" fetchPriority="high" decoding="sync" />
                </div>
            </div>

            <div className="absolute top-[10%] left-0 w-full overflow-hidden opacity-60">
                <div className="flex w-max animate-clouds-mid">
                    <img src="/loading_screen/clouds2_w2250.webp" className="h-[50vh] w-auto shrink-0" fetchPriority="high" decoding="sync" />
                    <img src="/loading_screen/clouds2_w2250.webp" className="h-[50vh] w-auto shrink-0" fetchPriority="high" decoding="sync" />
                </div>
            </div>

            <div className="absolute top-[25%] left-0 w-full overflow-hidden opacity-90">
                <div className="flex w-max animate-clouds-slow">
                    <img src="/loading_screen/clouds1_w1800.webp" className="h-[25vh] w-auto shrink-0" fetchPriority="high" decoding="sync" />
                    <img src="/loading_screen/clouds1_w1800.webp" className="h-[25vh] w-auto shrink-0" fetchPriority="high" decoding="sync" />
                </div>
            </div>

            <div className="absolute bottom-0 -left-24 w-auto h-[50vh]">
                <div className="relative w-full h-full">
                    <img
                        src="/loading_screen/templar_w350.webp"
                        className="w-full h-full"
                        fetchPriority="high"
                        decoding="sync"
                    />
                    <img
                        src="/loading_screen/templarhand_w350.webp"
                        className="animate-hand origin-left absolute -bottom-10 -right-[105px]"
                        fetchPriority="high"
                        decoding="sync"
                    />
                </div>
            </div>

            <div className="absolute bottom-0 -right-16 w-auto h-[50vh]">
                <div className="relative w-full h-full">
                    <img
                        src="/loading_screen/merc_w500.webp"
                        className="w-full h-full"
                        fetchPriority="high"
                        decoding="sync"
                    />
                    <div className="absolute bottom-0 right-0 scale-60">
                        <img
                            src="/loading_screen/merchand_w350.webp"
                            className="animate-hand origin-right-top"
                            fetchPriority="high"
                            decoding="sync"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}