using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("AeroSim 3D - PC Case Airflow & Thermal Physics Studio")]
[assembly: AssemblyDescription("https://github.com/Faishal-Monir/AeroSim-3D-PC-Case-Airflow-Thermal-Physics-Studio")]
[assembly: AssemblyCompany("Faishal-Monir (github.com/Faishal-Monir)")]
[assembly: AssemblyProduct("AeroSim 3D")]
[assembly: AssemblyCopyright("Copyright (c) 2026 Faishal Monir (github.com/Faishal-Monir)")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace AeroSimStandalone
{
    internal static class Program
    {
        private static readonly Dictionary<string, byte[]> EmbeddedAssets =
            new Dictionary<string, byte[]>(StringComparer.OrdinalIgnoreCase);

        private static TcpListener _listener;
        private static volatile bool _running = true;
        private static string _sessionToken = "";
        private static string _appUrl = "";
        private static Form _mainForm;

        [STAThread]
        private static void Main(string[] args)
        {
            bool noBrowser = Array.Exists(args, a => string.Equals(a, "--no-browser", StringComparison.OrdinalIgnoreCase));

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            LoadEmbeddedAssets();
            _sessionToken = GenerateTokenHex(16);

            _listener = new TcpListener(IPAddress.Loopback, 0);
            _listener.Start();
            int port = ((IPEndPoint)_listener.LocalEndpoint).Port;
            _appUrl = "http://127.0.0.1:" + port + "/";

            Thread serverThread = new Thread(AcceptLoop)
            {
                IsBackground = true,
                Name = "AeroSimLoopbackHttp"
            };
            serverThread.Start();

            if (noBrowser)
            {
                Console.WriteLine("URL=" + _appUrl);
                Console.Out.Flush();
                Thread.Sleep(Timeout.Infinite);
                return;
            }

            LaunchBrowser(_appUrl);

            _mainForm = CreateControlWindow();
            Application.Run(_mainForm);
            ShutdownServer();
        }

        private static void LoadEmbeddedAssets()
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            foreach (string resName in asm.GetManifestResourceNames())
            {
                using (Stream s = asm.GetManifestResourceStream(resName))
                {
                    if (s == null) continue;
                    using (MemoryStream ms = new MemoryStream())
                    {
                        s.CopyTo(ms);
                        EmbeddedAssets[resName] = ms.ToArray();
                    }
                }
            }
        }

        private static string GenerateTokenHex(int byteLength)
        {
            byte[] buf = new byte[byteLength];
            using (RNGCryptoServiceProvider rng = new RNGCryptoServiceProvider())
            {
                rng.GetBytes(buf);
            }
            StringBuilder sb = new StringBuilder(byteLength * 2);
            for (int i = 0; i < buf.Length; i++)
            {
                sb.Append(buf[i].ToString("x2"));
            }
            return sb.ToString();
        }

        private static void LaunchBrowser(string url)
        {
            try
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            }
            catch
            {
                // User can click "Open in Browser" from the control dialog if browser launch is blocked
            }
        }

        private const string RepoUrl = "https://github.com/Faishal-Monir/AeroSim-3D-PC-Case-Airflow-Thermal-Physics-Studio";

        private static Form CreateControlWindow()
        {
            Form form = new Form
            {
                Text = "AeroSim 3D \u2022 Standalone (@Faishal-Monir)",
                Width = 400,
                Height = 205,
                StartPosition = FormStartPosition.CenterScreen,
                FormBorderStyle = FormBorderStyle.FixedSingle,
                MaximizeBox = false,
                BackColor = Color.FromArgb(9, 9, 11),
                ForeColor = Color.FromArgb(244, 244, 245),
                Font = new Font("Segoe UI", 9.25f)
            };

            Label title = new Label
            {
                Text = "AeroSim 3D is running locally",
                Font = new Font("Segoe UI Semibold", 10.5f),
                ForeColor = Color.FromArgb(244, 244, 245),
                Location = new Point(18, 16),
                AutoSize = true
            };

            Label urlLabel = new Label
            {
                Text = _appUrl + "  (loopback only)",
                Font = new Font("Consolas", 8.75f),
                ForeColor = Color.FromArgb(161, 161, 170),
                Location = new Point(18, 42),
                AutoSize = true
            };

            Label hint = new Label
            {
                Text = "Use Exit in the browser tab or click Exit Simulator below to close.",
                ForeColor = Color.FromArgb(113, 113, 122),
                Location = new Point(18, 66),
                Size = new Size(350, 32)
            };

            Button openBtn = new Button
            {
                Text = "Open in Browser",
                Location = new Point(18, 102),
                Size = new Size(168, 32),
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(39, 39, 42),
                ForeColor = Color.FromArgb(244, 244, 245),
                Cursor = Cursors.Hand
            };
            openBtn.FlatAppearance.BorderColor = Color.FromArgb(63, 63, 70);
            openBtn.Click += (s, e) => LaunchBrowser(_appUrl);

            Button exitBtn = new Button
            {
                Text = "Exit Simulator",
                Location = new Point(196, 102),
                Size = new Size(168, 32),
                FlatStyle = FlatStyle.Flat,
                BackColor = Color.FromArgb(24, 24, 27),
                ForeColor = Color.FromArgb(252, 165, 165),
                Cursor = Cursors.Hand
            };
            exitBtn.FlatAppearance.BorderColor = Color.FromArgb(127, 29, 29);
            exitBtn.Click += (s, e) =>
            {
                ShutdownServer();
                form.Close();
            };

            LinkLabel creditLink = new LinkLabel
            {
                Text = "GitHub: @Faishal-Monir / AeroSim-3D",
                Font = new Font("Consolas", 8.25f),
                LinkColor = Color.FromArgb(113, 113, 122),
                ActiveLinkColor = Color.FromArgb(228, 228, 231),
                VisitedLinkColor = Color.FromArgb(113, 113, 122),
                Location = new Point(18, 144),
                AutoSize = true,
                LinkBehavior = LinkBehavior.HoverUnderline
            };
            creditLink.LinkClicked += (s, e) => LaunchBrowser(RepoUrl);

            form.FormClosing += (s, e) => ShutdownServer();

            form.Controls.Add(title);
            form.Controls.Add(urlLabel);
            form.Controls.Add(hint);
            form.Controls.Add(openBtn);
            form.Controls.Add(exitBtn);
            form.Controls.Add(creditLink);

            return form;
        }

        private static void ShutdownServer()
        {
            _running = false;
            try
            {
                if (_listener != null) _listener.Stop();
            }
            catch
            {
                // Already stopped
            }
        }

        private static void AcceptLoop()
        {
            while (_running)
            {
                try
                {
                    TcpClient client = _listener.AcceptTcpClient();
                    ThreadPool.QueueUserWorkItem(HandleClient, client);
                }
                catch
                {
                    if (!_running) break;
                }
            }
        }

        private static void HandleClient(object state)
        {
            using (TcpClient client = (TcpClient)state)
            {
                client.ReceiveTimeout = 3000;
                client.SendTimeout = 5000;

                try
                {
                    using (NetworkStream stream = client.GetStream())
                    {
                        byte[] headerBuf = ReadHeaderBytes(stream, 16384);
                        if (headerBuf.Length == 0) return;

                        string rawReq = Encoding.ASCII.GetString(headerBuf);
                        string[] lines = rawReq.Split(new[] { "\r\n" }, StringSplitOptions.None);
                        if (lines.Length == 0) return;

                        string[] reqParts = lines[0].Split(' ');
                        if (reqParts.Length < 2) return;

                        string method = reqParts[0].ToUpperInvariant();
                        string rawTarget = reqParts[1];
                        int qIdx = rawTarget.IndexOf('?');
                        string path = qIdx >= 0 ? rawTarget.Substring(0, qIdx) : rawTarget;

                        Dictionary<string, string> headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                        for (int i = 1; i < lines.Length; i++)
                        {
                            if (string.IsNullOrEmpty(lines[i])) break;
                            int colon = lines[i].IndexOf(':');
                            if (colon > 0)
                            {
                                string k = lines[i].Substring(0, colon).Trim();
                                string v = lines[i].Substring(colon + 1).Trim();
                                headers[k] = v;
                            }
                        }

                        if (method == "POST" && path == "/api/shutdown")
                        {
                            string token;
                            if (!headers.TryGetValue("X-Exit-Token", out token) || !FixedTimeEquals(token, _sessionToken))
                            {
                                SendResponse(stream, "403 Forbidden", "application/json; charset=utf-8",
                                    Encoding.UTF8.GetBytes("{\"error\":\"forbidden\"}"), true, false);
                                return;
                            }

                            SendResponse(stream, "200 OK", "application/json; charset=utf-8",
                                Encoding.UTF8.GetBytes("{\"ok\":true}"), true, false);
                            stream.Flush();
                            try { client.Client.Shutdown(SocketShutdown.Send); } catch { }

                            ThreadPool.QueueUserWorkItem(_ =>
                            {
                                Thread.Sleep(120);
                                ShutdownServer();
                                if (_mainForm != null && !_mainForm.IsDisposed)
                                {
                                    try
                                    {
                                        _mainForm.BeginInvoke(new Action(() =>
                                        {
                                            if (_mainForm != null && !_mainForm.IsDisposed)
                                                _mainForm.Close();
                                        }));
                                    }
                                    catch
                                    {
                                        Environment.Exit(0);
                                    }
                                }
                                else
                                {
                                    Environment.Exit(0);
                                }
                            });
                            return;
                        }

                        if (method != "GET" && method != "HEAD")
                        {
                            SendResponse(stream, "405 Method Not Allowed", "text/plain; charset=utf-8",
                                Encoding.UTF8.GetBytes("Method Not Allowed"), true, method == "HEAD");
                            return;
                        }

                        string clean = path.TrimStart('/').Replace('\\', '/');
                        if (clean.Contains(".."))
                        {
                            SendResponse(stream, "400 Bad Request", "text/plain; charset=utf-8",
                                Encoding.UTF8.GetBytes("Bad Request"), true, method == "HEAD");
                            return;
                        }

                        string resKey = string.IsNullOrEmpty(clean) ? "dist/index.html" : "dist/" + clean;
                        byte[] body;
                        if (!EmbeddedAssets.TryGetValue(resKey, out body))
                        {
                            // SPA route fallback only when path has no file extension
                            if (!clean.Contains("."))
                            {
                                resKey = "dist/index.html";
                                EmbeddedAssets.TryGetValue(resKey, out body);
                            }
                        }

                        if (body == null)
                        {
                            SendResponse(stream, "404 Not Found", "text/plain; charset=utf-8",
                                Encoding.UTF8.GetBytes("Not Found"), true, method == "HEAD");
                            return;
                        }

                        bool isHtml = resKey.EndsWith("index.html", StringComparison.OrdinalIgnoreCase);
                        if (isHtml)
                        {
                            string html = Encoding.UTF8.GetString(body);
                            string injection = "<script>window.__AEROSIM_STANDALONE__={token:\"" + _sessionToken + "\"};</script>";
                            html = html.Replace("</head>", injection + "</head>");
                            body = Encoding.UTF8.GetBytes(html);
                        }

                        string mime = GetMimeType(resKey);
                        SendResponse(stream, "200 OK", mime, body, isHtml, method == "HEAD");
                    }
                }
                catch
                {
                    // Closed/timed-out browser socket
                }
            }
        }

        private static byte[] ReadHeaderBytes(NetworkStream stream, int maxBytes)
        {
            using (MemoryStream ms = new MemoryStream())
            {
                byte[] b = new byte[1];
                int state = 0;
                while (ms.Length < maxBytes)
                {
                    int read = stream.Read(b, 0, 1);
                    if (read <= 0) break;
                    ms.WriteByte(b[0]);
                    byte ch = b[0];
                    if ((state == 0 && ch == '\r') || (state == 2 && ch == '\r')) state++;
                    else if ((state == 1 && ch == '\n') || (state == 3 && ch == '\n'))
                    {
                        state++;
                        if (state == 4) break;
                    }
                    else state = (ch == '\r') ? 1 : 0;
                }
                return ms.ToArray();
            }
        }

        private static bool FixedTimeEquals(string a, string b)
        {
            if (a == null || b == null) return false;
            int diff = a.Length ^ b.Length;
            int len = Math.Min(a.Length, b.Length);
            for (int i = 0; i < len; i++) diff |= a[i] ^ b[i];
            return diff == 0;
        }

        private static string GetMimeType(string key)
        {
            string lower = key.ToLowerInvariant();
            if (lower.EndsWith(".html")) return "text/html; charset=utf-8";
            if (lower.EndsWith(".js") || lower.EndsWith(".mjs")) return "application/javascript; charset=utf-8";
            if (lower.EndsWith(".css")) return "text/css; charset=utf-8";
            if (lower.EndsWith(".svg")) return "image/svg+xml";
            if (lower.EndsWith(".json")) return "application/json; charset=utf-8";
            if (lower.EndsWith(".png")) return "image/png";
            if (lower.EndsWith(".wasm")) return "application/wasm";
            return "application/octet-stream";
        }

        private static void SendResponse(
            NetworkStream stream,
            string status,
            string contentType,
            byte[] body,
            bool noStore,
            bool headOnly)
        {
            string cacheHeader = noStore
                ? "no-store, max-age=0"
                : "public, max-age=31536000, immutable";

            string headerText =
                "HTTP/1.1 " + status + "\r\n" +
                "Content-Type: " + contentType + "\r\n" +
                "Content-Length: " + body.Length + "\r\n" +
                "Cache-Control: " + cacheHeader + "\r\n" +
                "X-Content-Type-Options: nosniff\r\n" +
                "X-Frame-Options: SAMEORIGIN\r\n" +
                "Referrer-Policy: no-referrer\r\n" +
                "Connection: close\r\n\r\n";

            byte[] headerBytes = Encoding.ASCII.GetBytes(headerText);
            stream.Write(headerBytes, 0, headerBytes.Length);
            if (!headOnly && body.Length > 0)
            {
                stream.Write(body, 0, body.Length);
            }
        }
    }
}
