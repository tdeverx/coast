// Only the model and runtime travel over the network. Artwork stays in this worker.
let estimator;
self.onmessage = async ({ data: image }) => {
  try {
    const { pipeline, RawImage, env } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js');
    env.allowLocalModels = false;
    env.backends.onnx.wasm.numThreads = 1;
    estimator ??= await pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small', {
      device: 'wasm', dtype: 'q8', revision: '4472b7362082ad9968fee890ca0f1e5aca36b93d'
    });
    const input = new RawImage(image.data, image.width, image.height, 4).rgb();
    const { depth } = await estimator(input);
    self.postMessage({ width: depth.width, height: depth.height, values: depth.data }, [depth.data.buffer]);
  } catch (error) {
    console.error('Coin depth estimation:', error);
    self.postMessage({ error: 'Depth estimation failed. Check the model download or retry.' });
  }
};
