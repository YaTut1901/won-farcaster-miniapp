import { PrizeType } from "../../lib/gridMapping"
import { useRef, useEffect, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { prizeTypeMessage, prizeTypeModel } from "../../lib/gridMapping";
import { useAccount, useSignMessage } from "wagmi";
import { getSignMessage } from "~/lib/utils";
import type { CellCheckResult } from "./Map";

type ClaimPrizeWindowParams = { mapId: number, id: number, row: number, col: number, prizeType: PrizeType, token: string, cellCacheRef: React.RefObject<Map<string, CellCheckResult>>, onClose: () => void }

type ClaimState = "idle" | "signing" | "claiming" | "success" | "error";

export default function ClaimPrizeWindow({ mapId, id, row, col, prizeType, token, cellCacheRef, onClose }: ClaimPrizeWindowParams) {
    const modelContainer = useRef<HTMLDivElement>(null);
    const modelRef = useRef<THREE.Group | null>(null);
    const { signMessageAsync } = useSignMessage();
    const { address } = useAccount();
    const [claimState, setClaimState] = useState<ClaimState>("idle");

    const markPrizeTaken = async (
        prizeId: number,
        rowIndex: number,
        colIndex: number,
        signer: `0x${string}`
    ) => {
        const key = `${rowIndex}-${colIndex}`;
        const expires = new Date(Date.now() + 60 * 1000).toISOString();
        const message = getSignMessage(
            { map: mapId, row: rowIndex, col: colIndex },
            { expires, signer }
        );

        setClaimState("signing");

        const onSuccess = (signature: string) => {
            setClaimState("claiming");
            const payload = {
                id: prizeId,
                meta: {
                    signature,
                    expires,
                    signer,
                },
            };

            fetch("/api/prizes", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(payload),
            }).then(async (response) => {
                if (!response.ok) {
                    const error = await response.json().catch(() => ({}));
                    setClaimState("error");
                } else {
                    const result = await response.json().catch(() => ({}));
                    const cached = cellCacheRef.current.get(key);
                    if (cached) {
                        cellCacheRef.current.set(key, { ...cached, available: false });
                    }
                    setClaimState("success");
                    setTimeout(() => onClose(), 1200);
                }
            }).catch(() => {
                setClaimState("error");
            });
        };

        try {
            return await signMessageAsync({ message }, { onSuccess });
        } catch {
            setClaimState("error");
        }
    };

    useEffect(() => {
        if (!modelContainer.current) return;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(60, modelContainer.current.clientWidth / modelContainer.current.clientHeight, 0.1, 1000);
        camera.position.set(0, 1, 3);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(modelContainer.current.clientWidth, modelContainer.current.clientHeight);
        modelContainer.current.innerHTML = '';
        modelContainer.current.appendChild(renderer.domElement);

        // Make ambient brighter
        const ambient = new THREE.AmbientLight(0xffffff, 2); // 2× brighter

        // Make directional light brighter
        const dir = new THREE.DirectionalLight(0xffffff, 5); // 5× brighter
        dir.position.set(5, 5, 5);
        scene.add(ambient, dir);


        const loader = new GLTFLoader();
        loader.load(prizeTypeModel[prizeType], (gltf) => {
            const model = gltf.scene;

            // Wrap in a group for pivot
            const group = new THREE.Group();
            group.add(model);
            modelRef.current = group;

            // Compute bounding box
            const box = new THREE.Box3().setFromObject(group);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);

            scene.add(group);

            // Adjust camera to fit model
            camera.position.set(0, size.y / 2, size.z * 4);
            camera.lookAt(0, size.y / 2, 0);
        }, undefined, (error) => {
            console.error('GLTF load error:', error);
        });

        const clock = new THREE.Clock();

        const animate = () => {
            requestAnimationFrame(animate);

            const time = clock.getElapsedTime();

            if (modelRef.current) {
                modelRef.current.rotation.y += 0.01;

                modelRef.current.position.y = Math.sin(time * 2) * 0.1;
            }

            renderer.render(scene, camera);
        };
        animate();

        // cleanup on unmount
        return () => {
            renderer.dispose();
            if (modelContainer.current) {
                modelContainer.current.innerHTML = '';
            }
        };
    }, []);

    const buttonText = (() => {
        switch (claimState) {
            case "signing": return "Sign message...";
            case "claiming": return "Claiming...";
            case "success": return "✓ Claimed!";
            case "error": return "Failed — Retry";
            default: return "Claim Chest";
        }
    })();

    const isDisabled = claimState === "signing" || claimState === "claiming" || claimState === "success";

    return <div className="w-full h-full flex items-center justify-center absolute top-0 left-0 backdrop-blur-md animate-fade-in" onClick={onClose}>
        <div className="w-3/4 h-3/4 flex relative items-center justify-center bg-[url('/city_circle/panel_texture.webp')] bg-cover bg-center" onClick={(e) => e.stopPropagation()}>
            <div className="w-full h-full relative flex">
                <img
                    src="/city_circle/h_border.png"
                    alt=""
                    className="absolute top-0 left-0 w-full h-[6px] pointer-events-none"
                />
                <img
                    src="/city_circle/corner.png"
                    alt=""
                    className="absolute top-0 left-0 w-[30px] h-[30px] z-10 pointer-events-none"
                />
                <img
                    src="/city_circle/corner.png"
                    alt=""
                    className="absolute top-0 right-0 w-[30px] h-[30px] z-10 rotate-[90deg] pointer-events-none"
                />
                <img
                    src="/city_circle/h_border.png"
                    alt=""
                    className="absolute bottom-0 left-0 w-full h-[6px] pointer-events-none"
                />
                <img
                    src="/city_circle/corner.png"
                    alt=""
                    className="absolute bottom-0 right-0 w-[30px] h-[30px] z-10 rotate-[180deg] pointer-events-none"
                />
                <img
                    src="/city_circle/corner.png"
                    alt=""
                    className="absolute bottom-0 left-0 w-[30px] h-[30px] z-10 rotate-[-90deg] pointer-events-none"
                />
                <img
                    src="/city_circle/v_border_right.png"
                    alt=""
                    className="absolute top-0 right-0 w-[6px] h-full pointer-events-none"
                />
                <img
                    src="/city_circle/v_border_right.png"
                    alt=""
                    className="absolute top-0 left-0 w-[6px] h-full pointer-events-none"
                />
                <img
                    src="/city_circle/centered_corner_vertical.png"
                    alt=""
                    className="absolute top-[50%] translate-y-[-50%] h-10 left-0 pointer-events-none"
                />
                <img
                    src="/city_circle/centered_corner_vertical.png"
                    alt=""
                    className="absolute top-[50%] translate-y-[-50%] rotate-[180deg] h-10 right-0 pointer-events-none"
                />
            </div>
            <div ref={modelContainer} className="absolute top-0 left-0 w-full h-full" />

            {/* Close button */}
            <button
                onClick={onClose}
                className="absolute top-3 right-4 z-20 font-marta text-[#7a6e68] text-lg hover:text-[#B8AFAA] transition-colors duration-200"
            >
                ✕
            </button>

            <div className="absolute top-0 left-0 w-full h-full flex flex-col items-center justify-between font-marta p-6 text-[#B8AFAA] text-center text-xl font-bold">
                <div className="flex flex-col items-center gap-1">
                    <div className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                        {prizeTypeMessage[prizeType]}
                    </div>
                </div>

                {/* Success overlay */}
                {claimState === "success" && (
                    <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none">
                        <div className="text-4xl animate-fade-in">🎉</div>
                    </div>
                )}

                <button 
                    className="relative px-10 py-2 font-imfell text-2xl bg-[url('/city_circle/panel_texture.webp')] bg-cover bg-center transition-[filter,opacity] duration-200 hover:brightness-125 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:brightness-100 group" 
                    disabled={isDisabled}
                    onClick={() => {
                        if (claimState === "error") {
                            setClaimState("idle");
                        }
                        markPrizeTaken(id, row, col, address as `0x${string}`);
                    }}
                >
                    {/* Top border */}
                    <img src="/city_circle/h_border.png" alt="" className="absolute top-0 left-0 w-full h-[5px] pointer-events-none" />
                    {/* Bottom border */}
                    <img src="/city_circle/h_border.png" alt="" className="absolute bottom-0 left-0 w-full h-[5px] -scale-y-100 pointer-events-none" />
                    {/* Left border */}
                    <img src="/city_circle/v_border_right.png" alt="" className="absolute top-[13px] bottom-[13px] left-0 h-[calc(100%-26px)] w-[5px] pointer-events-none" />
                    {/* Right border */}
                    <img src="/city_circle/v_border_right.png" alt="" className="absolute top-[13px] bottom-[13px] right-0 h-[calc(100%-26px)] w-[5px] -scale-x-100 pointer-events-none" />
                    {/* Top left corner */}
                    <img src="/city_circle/corner.png" alt="" className="absolute top-0 left-0 w-[13px] h-[13px] pointer-events-none" />
                    {/* Top right corner */}
                    <img src="/city_circle/corner.png" alt="" className="absolute top-0 right-0 w-[13px] h-[13px] -scale-x-100 pointer-events-none" />
                    {/* Bottom left corner */}
                    <img src="/city_circle/corner.png" alt="" className="absolute bottom-0 left-0 w-[13px] h-[13px] -scale-y-100 pointer-events-none" />
                    {/* Bottom right corner */}
                    <img src="/city_circle/corner.png" alt="" className="absolute bottom-0 right-0 w-[13px] h-[13px] -scale-100 pointer-events-none" />
                    <span className={`relative z-10 transition-colors duration-200 ${claimState === "success" ? "text-[#22c55e]" : claimState === "error" ? "text-[#ef4444]" : "text-[#d4c8b8]"}`}>
                        {buttonText}
                    </span>
                </button>
            </div>
        </div>
    </div>
}