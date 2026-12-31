using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;

class InstallerTest {
  static void Check(bool ok, string message) {
    if (!ok) throw new Exception(message);
  }

  static void Fixture(string path, string version) {
    Directory.CreateDirectory(Path.Combine(path, @"resources\app\dist"));
    File.WriteAllText(Path.Combine(path, "AFace Attendance.exe"), version);
    File.WriteAllText(Path.Combine(path, @"resources\app\package.json"), "{\"name\":\"aface-attendance-desktop\"}");
    File.WriteAllText(Path.Combine(path, @"resources\app\dist\index.html"), version);
    File.WriteAllText(Path.Combine(path, ".env"), "AFACE_SERVER=https://aface.intern.id.vn");
  }

  static void Extract(string filename, string dir) {
    var package = Assembly.LoadFile(Path.GetFullPath(Path.Combine("release", filename)));
    using (var archive = new ZipArchive(package.GetManifestResourceStream("app.zip"))) {
      archive.ExtractToDirectory(dir);
    }
  }

  [STAThread]
  static void Main() {
    string root = Path.GetFullPath(Path.Combine(".smoke", "offline-" + Guid.NewGuid().ToString("N")));
    Directory.CreateDirectory(root);
    try {
      string record = Path.Combine(root, "install.txt");
      string[] links = {Path.Combine(root,"desktop.lnk"),Path.Combine(root,"start.lnk")};
      string legacy = Path.Combine(root,"app-38fcd6ab");
      string stage = Path.Combine(root,"stage");
      string index = Path.Combine(legacy, @"resources\app\dist\index.html");
      string exe = Path.Combine(legacy, "AFace Attendance.exe");
      string config = Path.Combine(legacy,".env");
      Check(Installer.FindApp(record,links) == null, "empty machine");
      Fixture(stage, "old");
      Installer.Apply(stage, legacy);
      Installer.SaveLinks(legacy,record,links);
      File.Delete(record);
      Check(Installer.FindApp(record,links) == legacy, "legacy shortcut");
      File.Delete(links[0]);
      Check(Installer.FindApp(record,links) == legacy, "start menu");
      File.WriteAllText(config,"AFACE_SERVER=http://localhost:8080");
      File.WriteAllText(Path.Combine(legacy,"notes.txt"), "keep");
      Fixture(stage,"new");
      using (var locked = File.Open(index,FileMode.Open,FileAccess.Read,FileShare.None)) {
        bool failed = false;
        try { Installer.Apply(stage,legacy); }
        catch (IOException) { failed = true; }
        Check(failed,"expected locked file error");
      }
      Check(File.ReadAllText(exe) == "old" && File.ReadAllText(index) == "old", "rollback");
      Fixture(stage,"new");
      Installer.Apply(stage,legacy);
      Installer.SaveLinks(legacy,record,links);
      Check(File.ReadAllText(exe) == "new" && File.ReadAllText(index) == "new", "updated files");
      Check(File.ReadAllText(config) == "AFACE_SERVER=http://localhost:8080", "custom server");
      Check(File.ReadAllText(Path.Combine(legacy,"notes.txt")) == "keep", "unrelated file");
      File.Delete(links[0]); File.Delete(links[1]);
      Check(Installer.FindApp(record,links) == legacy,"remembered path");
      Check(Directory.GetDirectories(root,"app*").Length == 1, "duplicate install");
      Console.WriteLine("PASS install, shortcuts, rollback, update in place, custom config and saved path");
      const string previous = "AFace-Attendance-Setup-before-offline-update.exe";
      if (File.Exists(Path.Combine("release", previous))) {
        string installed = Path.Combine(root, "previous");
        string fresh = Path.Combine(root, "fresh");
        Extract(previous, installed);
        Extract("AFace-Attendance-Setup.exe", fresh);
        string env = Path.Combine(installed, ".env");
        File.WriteAllText(env, "AFACE_SERVER=http://localhost:8080");
        string manifest = @"resources\app\package.json";
        string expected = File.ReadAllText(Path.Combine(fresh, manifest));
        Installer.Apply(fresh, installed);
        Check(File.ReadAllText(Path.Combine(installed, manifest)) == expected, "new package");
        Check(File.ReadAllText(env) == "AFACE_SERVER=http://localhost:8080", "preserve local config");
        Console.WriteLine("PASS full installer payload upgrade " + expected);
      }
    } finally { Directory.Delete(root,true); }
  }
}
