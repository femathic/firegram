import { useState, useEffect } from 'react';
import { projectFirestore, timestamp } from '../firebase/config';

const cloudName = process.env.REACT_APP_CLOUDINARY_CLOUD_NAME;
const uploadPreset = process.env.REACT_APP_CLOUDINARY_UPLOAD_PRESET;

// Uploads the image to Cloudinary (unsigned, directly from the browser) and
// records the resulting URL in Firestore. Firestore remains the source of
// truth for the gallery listing; only the file hosting moved off Firebase.
const useStorage = (file) => {
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [url, setUrl] = useState(null);

  useEffect(() => {
    if (!file) return undefined;

    if (!cloudName || !uploadPreset) {
      setError(new Error('Cloudinary is not configured. Set REACT_APP_CLOUDINARY_CLOUD_NAME and REACT_APP_CLOUDINARY_UPLOAD_PRESET.'));
      return undefined;
    }

    let isMounted = true;
    const collectionRef = projectFirestore.collection('images');

    const data = new FormData();
    data.append('file', file);
    data.append('upload_preset', uploadPreset);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`);

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && isMounted) {
        setProgress((e.loaded / e.total) * 100);
      }
    });

    xhr.addEventListener('load', () => {
      if (!isMounted) return;
      if (xhr.status >= 200 && xhr.status < 300) {
        const res = JSON.parse(xhr.responseText);
        collectionRef.add({ url: res.secure_url, createdAt: timestamp(), name: file.name });
        setUrl(res.secure_url);
      } else {
        setError(new Error(`Upload failed (${xhr.status})`));
      }
    });

    xhr.addEventListener('error', () => {
      if (isMounted) setError(new Error('Upload failed'));
    });

    xhr.send(data);

    return () => {
      isMounted = false;
      xhr.abort();
    };
  }, [file]);

  return { progress, url, error };
};

export default useStorage;
