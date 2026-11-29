from main import Handler, init
from http.server import ThreadingHTTPServer
import os
if __name__ == '__main__':
    init()
    ThreadingHTTPServer((os.getenv('HOST', '127.0.0.1'), int(os.getenv('PORT', '8000'))), Handler).serve_forever()
