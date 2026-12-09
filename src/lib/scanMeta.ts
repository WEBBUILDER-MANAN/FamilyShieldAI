import { AudioLines, Clapperboard, FileText, Image as ImageIcon, MessageSquareWarning, MonitorPlay, QrCode, Smartphone } from "lucide-react";

export const SCAN_ICON = {
  message: MessageSquareWarning, audio: AudioLines, video: Clapperboard, meeting: MonitorPlay,
  photo: ImageIcon, screenshot: Smartphone, document: FileText, link: QrCode,
} as const;
export const SCAN_LABEL = {
  message: "Message", audio: "Audio", video: "Video", meeting: "Meeting",
  photo: "Photo", screenshot: "Screenshot", document: "Document", link: "Link / QR",
} as const;
