/// <reference types="vite/client" />

declare module 'monaco-editor/*?worker' {
  const workerConstructor: {
    new (): Worker;
  };
  export default workerConstructor;
}
