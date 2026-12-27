import path from 'node:path'
import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react-swc'
export default defineConfig({
 base:'/studio-assets/', plugins:[react()], resolve:{alias:{'@':path.resolve(__dirname,'./src')}},
 build:{outDir:'../../public/studio-assets',emptyOutDir:true,cssCodeSplit:false,
 rollupOptions:{input:'src/main.tsx',output:{entryFileNames:'studio.js',assetFileNames:'[name][extname]'}}}
})
