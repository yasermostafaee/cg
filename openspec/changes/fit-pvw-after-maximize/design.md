Desktop panels render in persistent child WebView documents. A ResizeObserver created in the
main window can wait for an update in that window before delivering a measurement from a
child document. Create the fit observer in the element's owning window. The same measurement
continues to size the checkerboard and the rehearsal frames without remounting their documents.
