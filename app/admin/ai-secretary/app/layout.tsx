import type {Metadata,Viewport} from "next";
import "./sheep.css";
export const metadata:Metadata={title:"小羊咩咩｜24 小時個人 AI 秘書",description:"私人工作台",manifest:"/sheep/manifest.webmanifest",icons:{icon:"/sheep/icon-192.png",apple:"/sheep/icon-180.png"},appleWebApp:{capable:true,title:"小羊咩咩",statusBarStyle:"default"},robots:{index:false,follow:false}};
export const viewport:Viewport={themeColor:"#d9f4ed",width:"device-width",initialScale:1,viewportFit:"cover"};
export default function SheepLayout({children}:{children:React.ReactNode}){return <div className="sheep-app">{children}</div>;}
