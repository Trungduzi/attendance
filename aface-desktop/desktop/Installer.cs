using System;
using System.Diagnostics;
using System.Collections.Generic;
using System.Threading;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
[assembly: AssemblyTitle("AFace Attendance Setup")]
[assembly: AssemblyVersion("1.0.5.0")]
class Installer {
  const string name = "AFace Attendance";

  static string ChooseDirectory(string initial, bool update) {
    using (var form = new Form())
    using (var picker = new FolderBrowserDialog()) {
      form.Text = (update ? "Cập nhật " : "Cài đặt ") + name;
      form.Font = new Font("Segoe UI", 10);
      form.FormBorderStyle = FormBorderStyle.FixedDialog;
      form.StartPosition = FormStartPosition.CenterScreen;
      form.MaximizeBox = form.MinimizeBox = false;
      form.BackColor = Color.White;
      form.ClientSize = new Size(612, 214);
      var heading = new Label {
        Text = update ? "Cập nhật AFace Attendance" : "Thư mục cài đặt", AutoSize = true, Location = new Point(20, 17),
        Font = new Font(form.Font.FontFamily, 15, FontStyle.Bold)
      };
      var path = new TextBox { Text = initial, Bounds = new Rectangle(24, 68, 414, 28) };
      var browse = new Button {
        Text = "Chọn thư mục…", Bounds = new Rectangle(448, 64, 140, 34),
        UseVisualStyleBackColor = true
      };
      var hint = new Label {
        Text = update ? "Giữ nguyên thư mục, cấu hình máy chủ và dữ liệu đăng nhập."
                      : "Ứng dụng sẽ nằm trong thư mục con app tại đây.",
        ForeColor = Color.DimGray, AutoSize = true, Location = new Point(21, 104)
      };
      var install = new Button {
        Text = update ? "Cập nhật" : "Cài đặt", Bounds = new Rectangle(356, 154, 112, 38),
        BackColor = Color.FromArgb(22, 90, 186), ForeColor = Color.White,
        FlatStyle = FlatStyle.Flat
      };
      var cancel = new Button {
        Text = "Hủy", Bounds = new Rectangle(478, 154, 110, 38),
        DialogResult = DialogResult.Cancel, UseVisualStyleBackColor = true
      };
      form.Controls.AddRange(new Control[]{heading, path, browse, hint, install, cancel});
      if (update) {
        browse.Visible = false;
        path.ReadOnly = true;
        path.Width = 564;
        path.SelectionStart = path.Text.Length;
        form.ActiveControl = install;
      }
      form.AcceptButton = install;
      form.CancelButton = cancel;
      picker.Description = "Chọn nơi cài đặt " + name;
      browse.Click += delegate {
        picker.SelectedPath = Directory.Exists(path.Text) ? path.Text : "";
        if (picker.ShowDialog(form) == DialogResult.OK) path.Text = picker.SelectedPath;
      };
      install.Click += delegate {
        try {
          if (update) {
            if (IsRunning(initial)) {
              MessageBox.Show(form, "Hãy thoát AFace Attendance rồi nhấn Cập nhật lại.", name);
              return;
            }
            form.DialogResult = DialogResult.OK;
            return;
          }
          string input = Environment.ExpandEnvironmentVariables(path.Text.Trim().Trim('"'));
          if (!System.Text.RegularExpressions.Regex.IsMatch(input, @"^[a-zA-Z]:[\\/]"))
            throw new ArgumentException(@"Nhập đường dẫn đầy đủ, ví dụ D:\Apps\AFace Attendance.");
          string folder = Path.GetFullPath(input);
          Directory.CreateDirectory(folder);
          using (File.Create(Path.Combine(folder, Path.GetRandomFileName()), 4096, FileOptions.DeleteOnClose)) {}
          path.Text = folder;
          form.DialogResult = DialogResult.OK;
        } catch (Exception ex) {
          MessageBox.Show(form, "Hãy chọn thư mục có quyền ghi.\n" + ex.Message,
                          name, MessageBoxButtons.OK, MessageBoxIcon.Warning);
          path.Focus();
        }
      };
      form.AutoScaleDimensions = new SizeF(96, 96);
      form.AutoScaleMode = AutoScaleMode.Dpi;
      return form.ShowDialog() == DialogResult.OK ? path.Text : null;
    }
  }

  const string exeName = name + ".exe";
  static readonly string programs = Path.Combine(
      Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", name);
  static readonly string record = Path.Combine(
      Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AFace Attendance", "install.txt");

  internal static bool IsApp(string dir) {
    if (String.IsNullOrWhiteSpace(dir) || !Path.IsPathRooted(dir)) return false;
    string manifest = Path.Combine(dir, "resources", "app", "package.json");
    return File.Exists(Path.Combine(dir, exeName)) && File.Exists(manifest) &&
      System.Text.RegularExpressions.Regex.IsMatch(File.ReadAllText(manifest),
        @"""name""\s*:\s*""aface-attendance-desktop""");
  }

  static bool IsRunning(string dir) {
    foreach (Process proc in Process.GetProcessesByName(name)) {
      using (proc) {
        try {
          if (String.Equals(proc.MainModule.FileName, Path.Combine(dir, exeName),
                            StringComparison.OrdinalIgnoreCase)) return true;
        } catch (InvalidOperationException) {}
          catch (System.ComponentModel.Win32Exception) {}
      }
    }
    return false;
  }

  internal static string FindApp(string location, string[] links) {
    if (File.Exists(location)) {
      string saved = File.ReadAllText(location).Trim();
      if (IsApp(saved)) return saved;
    }
    // The original installer only recorded the target in the Windows shortcuts.
    dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
    foreach (string link in links) {
      if (!File.Exists(link)) continue;
      string exe = shell.CreateShortcut(link).TargetPath;
      if (String.Equals(Path.GetFileName(exe), exeName, StringComparison.OrdinalIgnoreCase)
          && IsApp(Path.GetDirectoryName(exe))) return Path.GetDirectoryName(exe);
    }
    return null;
  }

  internal static void SaveLinks(string target, string location, string[] links) {
    Directory.CreateDirectory(Path.GetDirectoryName(location));
    File.WriteAllText(location, target);
    dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
    foreach (string link in links) {
      dynamic shortcut = shell.CreateShortcut(link);
      shortcut.TargetPath = Path.Combine(target, exeName);
      shortcut.WorkingDirectory = target;
      shortcut.Save();
    }
  }

  internal static void Apply(string staging, string target) {
    if (!IsApp(staging) || !File.Exists(Path.Combine(staging, "resources", "app", "dist", "index.html")))
      throw new InvalidDataException("Bộ cài không đầy đủ.");
    if (!Directory.Exists(target)) {
      Directory.Move(staging, target);
      return;
    }
    if (!IsApp(target) || IsRunning(target))
      throw new IOException("Hãy đóng ứng dụng và kiểm tra thư mục cài đặt.");
    // Only replace packaged files. Never overwrite the user's .env or remove unrelated files.
    string backup = staging + ".backup";
    Directory.CreateDirectory(backup);
    var applied = new Stack<string>();
    try {
      foreach (string source in Directory.GetFiles(staging, "*", SearchOption.AllDirectories)) {
        string relative = source.Substring(staging.Length + 1);
        string dest = Path.Combine(target, relative);
        string old = Path.Combine(backup, relative);
        if (relative == ".env" && File.Exists(dest)) continue;
        for (var dir = new DirectoryInfo(Path.GetDirectoryName(dest)); dir != null; dir = dir.Parent) {
          if (dir.Exists && (dir.Attributes & FileAttributes.ReparsePoint) != 0)
            throw new IOException("Thư mục ứng dụng chứa liên kết đến nơi khác.");
          if (String.Equals(dir.FullName, target, StringComparison.OrdinalIgnoreCase)) break;
        }
        Directory.CreateDirectory(Path.GetDirectoryName(dest));
        if (File.Exists(dest)) {
          Directory.CreateDirectory(Path.GetDirectoryName(old));
          File.Replace(source, dest, old);
        } else File.Move(source, dest);
        applied.Push(relative);
      }
    } catch {
      try {
        while (applied.Count > 0) {
          string relative = applied.Pop();
          string old = Path.Combine(backup, relative);
          string dest = Path.Combine(target, relative);
          if (File.Exists(old)) File.Replace(old, dest, null);
          else File.Delete(dest);
        }
      } catch (Exception ex) {
        throw new IOException("Không thể khôi phục đầy đủ. Bản sao nằm tại " + backup, ex);
      }
      Directory.Delete(backup, true);
      throw;
    }
    Directory.Delete(backup, true);
  }

  [STAThread]
  static int Main(string[] args) {
    bool verify = args.Length == 1 && args[0] == "--verify";
    try {
      using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("app.zip"))
      using (ZipArchive zip = new ZipArchive(stream)) {
        if (verify) {
          foreach (ZipArchiveEntry file in zip.Entries)
            using (Stream content = file.Open()) content.CopyTo(Stream.Null);
          return zip.GetEntry(exeName) == null || (zip.GetEntry("resources/app/dist/index.html") == null && zip.GetEntry(@"resources\app\dist\index.html") == null) ? 2 : 0;
        }
        Application.EnableVisualStyles();
        bool first;
        using (var guard = new Mutex(true, @"Local\AFaceAttendanceSetup", out first)) {
          if (!first) throw new IOException("Một bộ cài AFace đang chạy.");
          string[] links = {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), name + ".lnk"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), name + ".lnk")
          };
          string target = FindApp(record, links);
          if (target == null) {
            string parent = ChooseDirectory(programs, false);
            if (parent == null) return 0;
            target = IsApp(parent) ? parent : Path.Combine(parent, "app");
            if (Directory.Exists(target) && !IsApp(target))
              throw new IOException("Thư mục app đã được sử dụng. Hãy chọn thư mục khác.");
          }
          if (IsApp(target) && ChooseDirectory(target, true) == null) return 0;
          string staging = Path.Combine(Path.GetDirectoryName(target), ".aface-" + Guid.NewGuid().ToString("N"));
          try {
            zip.ExtractToDirectory(staging);
            Apply(staging, target);
          } finally {
            if (Directory.Exists(staging)) Directory.Delete(staging, true);
          }
          SaveLinks(target, record, links);
          Process.Start(Path.Combine(target, exeName));
        }
      }
      return 0;
    } catch (Exception ex) {
      if (!verify) MessageBox.Show(ex.Message, name);
      return 1;
    }
  }
}
