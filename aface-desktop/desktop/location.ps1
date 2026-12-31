$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$locator = [Windows.Devices.Geolocation.Geolocator,Windows.Devices.Geolocation,ContentType=WindowsRuntime]::new()
$locator.DesiredAccuracy = "High"
$op = $locator.GetGeopositionAsync([TimeSpan]::Zero,[TimeSpan]::FromSeconds(15))
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() |
  Where-Object { $_.Name -eq "AsTask" -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } |
  Select-Object -First 1
$type = [Windows.Devices.Geolocation.Geoposition,Windows.Devices.Geolocation,ContentType=WindowsRuntime]
$task = $asTask.MakeGenericMethod($type).Invoke($null,@($op))
$coord = $task.GetAwaiter().GetResult().Coordinate
@{lat=$coord.Point.Position.Latitude; lng=$coord.Point.Position.Longitude; accuracy=$coord.Accuracy} | ConvertTo-Json -Compress