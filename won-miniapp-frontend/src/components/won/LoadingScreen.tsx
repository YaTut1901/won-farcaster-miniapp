interface LoadingScreenProps {
  isVisible: boolean;
}

export default function LoadingScreen({ isVisible }: LoadingScreenProps) {
  if (!isVisible) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{
        backgroundImage: "url('/city_circle/panel_texture.webp')",
        backgroundRepeat: "repeat",
        backgroundSize: "auto",
      }}
    >
      <img
        src="/loading_screen/loading.gif"
        className="w-20 h-20"
      />
    </div>
  );
}
