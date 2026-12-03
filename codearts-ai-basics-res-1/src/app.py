import http.server
import socketserver
import webbrowser
import threading
import os
import sys

PORT = 8000
HOST = "127.0.0.1"
MAX_PORT_RETRIES = 5

HERE = os.path.dirname(os.path.abspath(__file__))
HTML_FILE = os.path.join(HERE, "index.html")


class HttpServerHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/" or self.path == "/index.html":
            try:
                if not os.path.exists(HTML_FILE):
                    self.send_error(500, "index.html not found")
                    return
                with open(HTML_FILE, "r", encoding="utf-8") as f:
                    content = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(content.encode("utf-8"))
            except Exception as e:
                self.send_error(500, f"Failed to read index.html: {e}")
        else:
            self.send_error(404, "Not Found")

    def log_message(self, format, *args):
        pass


def open_browser(url):
    try:
        success = webbrowser.open(url)
        if not success:
            print(f"\n浏览器未自动打开，请手动访问: {url}")
    except Exception:
        print(f"\n浏览器打开失败，请手动访问: {url}")


def main():
    if not os.path.exists(HTML_FILE):
        print(f"错误: 找不到 {HTML_FILE}，请确保 index.html 存在。")
        sys.exit(1)

    port = PORT
    server = None

    for attempt in range(MAX_PORT_RETRIES):
        try:
            server = socketserver.TCPServer((HOST, port), HttpServerHandler)
            break
        except OSError:
            print(f"端口 {port} 被占用，尝试 {port + 1} ...")
            port += 1

    if server is None:
        print(f"错误: 无法绑定端口（尝试 {PORT}-{PORT + MAX_PORT_RETRIES - 1} 均失败）。")
        sys.exit(1)

    url = f"http://{HOST}:{port}/"
    print(f"{'=' * 50}")
    print(f"  南京 3 天劳动节旅行攻略")
    print(f"  服务地址: {url}")
    print(f"  按 Ctrl+C 退出服务")
    print(f"{'=' * 50}")

    threading.Timer(0.5, open_browser, args=(url,)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n正在关闭服务...")
        server.shutdown()
        server.server_close()
        print("服务已关闭，再见！")


if __name__ == "__main__":
    main()