/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_API_BASE_URL: string;
    /** 見本（M2.5b）の既定の案。試作専用（src/proto/proto.ts）。 */
    readonly VITE_PROTO_SKELETON?: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
