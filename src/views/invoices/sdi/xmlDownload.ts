/** Downloads an XML text as a file (e-invoice export and SdI preview). */
export const downloadXml = (fileName: string, xml: string) => {
  const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
