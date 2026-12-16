// O programa que o cliente abre. Liga o servidor do app sem janela, abre o navegador e fica ao lado do relógio.
// Compilado por gerar.mjs com o csc que já vem no Windows (C# 5).
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Windows.Forms;

static class Licitacoes
{
    const string Nome = "Licitações";
    // Porta fixa: filtros e custos ficam no navegador, presos ao endereço. Só muda se outro programa já usar esta.
    const int PrimeiraPorta = 47173, Portas = 10;

    static readonly string Pasta = AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Dados = Environment.GetEnvironmentVariable("PASTA_DADOS")
        ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Licitacoes");
    static readonly object trava = new object();

    static Process servidor;
    static StreamWriter registro;
    static NotifyIcon icone;
    static string endereco;
    static volatile bool pronto;
    static bool abriu;

    [STAThread]
    static int Main(string[] args)
    {
        bool fechar = Array.IndexOf(args, "--fechar") >= 0, primeiro;
        using (var pedidoAbrir = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\Licitacoes.Abrir"))
        using (var pedidoFechar = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\Licitacoes.Fechar"))
        using (var unico = new Mutex(true, @"Local\Licitacoes.App", out primeiro))
        {
            if (fechar)
            {
                // Usado pelo instalador antes de atualizar ou remover.
                if (primeiro) return 0;
                pedidoFechar.Set();
                try { return unico.WaitOne(15000) ? 0 : 1; } catch (AbandonedMutexException) { return 0; }
            }
            if (!primeiro) { pedidoAbrir.Set(); return 0; }

            Application.EnableVisualStyles();
            try
            {
                Directory.CreateDirectory(Dados);
                AbrirRegistro();
                Ligar();
            }
            catch (Exception e)
            {
                MessageBox.Show("O app não conseguiu abrir.\n\n" + e.Message, Nome, MessageBoxButtons.OK, MessageBoxIcon.Error);
                Desligar();
                return 1;
            }
            MostrarIcone();
            using (var relogio = new System.Windows.Forms.Timer { Interval = 200 })
            {
                relogio.Tick += (s, e) =>
                {
                    if (pedidoFechar.WaitOne(0)) { Application.Exit(); return; }
                    if (pronto && !abriu) { abriu = true; AbrirNavegador(); Avisar(); }
                    else if (pedidoAbrir.WaitOne(0) && pronto) AbrirNavegador();
                    if (servidor.HasExited)
                    {
                        relogio.Stop();
                        var r = MessageBox.Show("O app parou de funcionar. Seus dados estão salvos.\n\nDetalhes em:\n" + Path.Combine(Dados, "registro.txt"),
                            Nome, MessageBoxButtons.RetryCancel, MessageBoxIcon.Warning);
                        if (r != DialogResult.Retry) { Application.Exit(); return; }
                        try { pronto = abriu = false; Ligar(); relogio.Start(); }
                        catch (Exception erro) { MessageBox.Show(erro.Message, Nome, MessageBoxButtons.OK, MessageBoxIcon.Error); Application.Exit(); }
                    }
                };
                relogio.Start();
                Application.Run();
            }
            icone.Visible = false;
            icone.Dispose();
            Desligar();
            unico.ReleaseMutex();
            return 0;
        }
    }

    static void Ligar()
    {
        int porta = PortaLivre();
        endereco = "http://localhost:" + porta + "/";
        var info = new ProcessStartInfo(Path.Combine(Pasta, "node.exe"), "--disable-warning=ExperimentalWarning src/servidor.js")
        {
            WorkingDirectory = Path.Combine(Pasta, "app"),
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = true, // quando este programa acaba, a entrada fecha e o servidor sai junto
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8
        };
        foreach (var v in new[] { "NODE_OPTIONS", "BANCO", "ARQUIVO_IA" }) info.EnvironmentVariables.Remove(v);
        info.EnvironmentVariables["PORT"] = porta.ToString();
        info.EnvironmentVariables["PASTA_DADOS"] = Dados;
        info.EnvironmentVariables["FECHAR_COM_O_APP"] = "1";
        servidor = new Process { StartInfo = info };
        servidor.OutputDataReceived += (s, e) => { Anotar(e.Data); if (e.Data != null && e.Data.StartsWith("Abra http")) pronto = true; };
        servidor.ErrorDataReceived += (s, e) => Anotar(e.Data);
        servidor.Start();
        servidor.BeginOutputReadLine();
        servidor.BeginErrorReadLine();
    }

    static void Desligar()
    {
        try
        {
            if (servidor != null && !servidor.HasExited)
            {
                servidor.StandardInput.Close();
                if (!servidor.WaitForExit(5000)) servidor.Kill();
            }
        }
        catch (InvalidOperationException) { }
        lock (trava) { if (registro != null) { registro.Dispose(); registro = null; } }
    }

    static int PortaLivre()
    {
        for (int p = PrimeiraPorta; p < PrimeiraPorta + Portas; p++)
        {
            var teste = new TcpListener(IPAddress.Loopback, p) { ExclusiveAddressUse = true };
            try { teste.Start(); teste.Stop(); return p; } catch (SocketException) { }
        }
        throw new Exception("Outros programas estão usando as portas do app. Reinicie o computador e tente de novo.");
    }

    static void AbrirRegistro()
    {
        string arquivo = Path.Combine(Dados, "registro.txt");
        bool grande = File.Exists(arquivo) && new FileInfo(arquivo).Length > 1000000;
        registro = new StreamWriter(arquivo, !grande, new UTF8Encoding(false)) { AutoFlush = true };
        Anotar("Aberto");
    }

    static void Anotar(string linha)
    {
        if (linha == null) return;
        lock (trava) { if (registro != null) registro.WriteLine(DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss ") + linha); }
    }

    static void MostrarIcone()
    {
        var menu = new ContextMenuStrip();
        var abrir = menu.Items.Add("Abrir o " + Nome, null, (s, e) => { if (pronto) AbrirNavegador(); });
        abrir.Font = new Font(abrir.Font, FontStyle.Bold);
        menu.Items.Add("Pasta dos dados", null, (s, e) => Iniciar(Dados));
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Fechar o app", null, (s, e) => Application.Exit());
        icone = new NotifyIcon { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath), Text = Nome, ContextMenuStrip = menu, Visible = true };
        icone.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left && pronto) AbrirNavegador(); };
    }

    /** Só na primeira vez: fechar a aba do navegador não fecha o app. */
    static void Avisar()
    {
        string marca = Path.Combine(Dados, "avisado.txt");
        if (File.Exists(marca)) return;
        icone.ShowBalloonTip(10000, "O app está aberto", "Para voltar a ele ou fechar, use este ícone ao lado do relógio.", ToolTipIcon.Info);
        File.WriteAllText(marca, "");
    }

    static void AbrirNavegador() { if (Environment.GetEnvironmentVariable("SEM_NAVEGADOR") == null) Iniciar(endereco); }

    static void Iniciar(string alvo)
    {
        try { Process.Start(new ProcessStartInfo(alvo) { UseShellExecute = true }); }
        catch (Exception) { MessageBox.Show("Abra este endereço no navegador:\n\n" + alvo, Nome, MessageBoxButtons.OK, MessageBoxIcon.Information); }
    }
}
