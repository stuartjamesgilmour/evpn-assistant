'use strict';

// 
// extension evpn-assistant - evpntoolkit.js
// JavaScript Gnome extension for ExpressVPN Shell Control.
// 
// @author Stuart J Gilmour
// @copyright Copyright 2026, Stuart J Gilmour.
// 
// Reference Materal:
// https://gjs.guide/guides/gio/subprocesses.html
// https://docs.gtk.org/glib/func.spawn_async_with_pipes.html

//
// @license
// The MIT License (MIT)
// 
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
// 
// The above copyright notice and this permission notice shall be included in
// all copies or substantial portions of the Software.
// 
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
// THE SOFTWARE.
// 

import GObject from 'gi://GObject';
import St from 'gi://St';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Utils from './utils.js';
import Clutter from 'gi://Clutter';
import GioUnix from 'gi://GioUnix';

Gio._promisify(Gio.Subprocess.prototype, 'communicate_utf8_async');

// 
// AssistantToolkit
// 
// @class AssistantToolkit
// @constructor
// @return {Object} instance
// 
export const AssistantToolkit = class AssistantToolkit 
{
     constructor() 
     {
          Utils.logInfo("AssistantToolkit Constructor");
     }

     //
     // Calls the expressvpn cli checking the connected state of the vpn connection
     // @method EVpnCommandStatus()
     // @return Symbol representing the vpn connection state
     //

     async EVpnCommandStatus()
     {
          let connectionState = Symbol.for("Unknown");

          var cmdArgs = ['/usr/local/bin/expressvpnctl', 'status'];

          var cmdType = Symbol.for("CheckVpnStatus");
          connectionState = await this._eVpnCommand(cmdArgs, cmdType);

          return connectionState;
     }

     //
     // Calls the expressvpn cli and connects to the chosen destination
     // @method EVpnCommandConnect()
     // @return Symbol representing the vpn connection state
     //

     async EVpnCommandConnect(vpnDest)
     {
          var cmdArgs = ['/usr/local/bin/expressvpnctl', 'connect'];
          cmdArgs.push(vpnDest);

          var cmdType = Symbol.for("Connect");

          let connectionState = Symbol.for("Unknown");
          connectionState = await this._eVpnCommand(cmdArgs, cmdType);
          return connectionState;
     }

     //
     // Calls the expressvpn cli and disconnects from the vpn
     // @method EVpnCommandDisconnect()
     // @return Symbol representing the vpn connection state
     //

     async EVpnCommandDisconnect()
     {
          var cmdArgs = ['/usr/local/bin/expressvpnctl', 'disconnect'];

          var cmdType = Symbol.for("Disconnect");

          let connectionState = Symbol.for("Unknown");
          connectionState = await this._eVpnCommand(cmdArgs, cmdType);
          return connectionState;
     }

     // 
     // @method _eVpnCommand
     // @description Generic method to execute cmds using a subprocess and process the results 
     //              on stdout
     // @private 
     // @param cmdArgs - array of strings representing the cmd to be executed
     // @param cmdType - Symbol to define the kind of cmd being executed.
     // 

     async _eVpnCommand(cmdArgs, cmdType) 
     {
          Utils.logDebug("Executing cmd: " + cmdArgs.join(" ") + ". Cmd type: " + Symbol.keyFor(cmdType).toString());

          let connectionState = Symbol.for("Unknown");

          try
          {
               // This correctly handles the argv array in GJS
               const proc = Gio.Subprocess.new(
                    cmdArgs,
                    Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE
               );

               // Natively read all stdout and stderr data as strings asynchronously
               // Note: communicate_utf8_async returns a tuple of [success, stdout, stderr] in older versions, 
               // but in modern ESM GJS it returns [stdout, stderr] directly.
               const [stdoutBytes, stderrBytes] = await proc.communicate_utf8_async(null, null);

               // Split standard output into an array of lines matching your original logic
               const stdoutLines = stdoutBytes ? stdoutBytes.split('\n').filter(line => line.length > 0) : [];

               Utils.logDebug("Lines read: " + stdoutLines.length);
               stdoutLines.forEach(element => Utils.logDebug(element));

               // Process the VPN status check results
               connectionState = await this._processVpnStatus(stdoutLines);

          }
          catch (e)
          {
               logError("Unable to determine VPN status. Child process most likely failed to read results. Is ExpressVPN installed? Error: " + e.message);
          }

          return connectionState;
     }

     //
     // @method _processVpnStatus
     // @private
     //
     // @description This callback processes the current state of the express VPN connection. 
     // 
     // The chain of events start from when the eVpnCommandStatus method call is made. This method
     // typically sets up a subprocess to execute the expressVPN status command as you would in shell. 
     // The output of the subprocess is handled in an asynchronous way with a watch added to the subprocess
     // using the process identifer. The eVpnCommandStatus has an anonymous function which gets called 
     // to notify that all the stdout has been read and the subprocess has completed.
     //  
     // This method is registered as a callback within the eVpnCommandStatus and is called from the internal 
     // anonymous function to return back the array of lines from reading the stdout.
     // 
     // The callback is now free to process the results and set the state for the extension 
     //
     // @param {Object} lineBuffer 
     // @returns {Object}
     //

     async _processVpnStatus(lineBuffer)
     {
          if (!lineBuffer || lineBuffer.length === 0)
          {
               return Symbol.for("Unknown");
          }

          for (const line of lineBuffer)
          {
               if (line.includes("Connected"))
               {
                    Utils.logInfo("*** Connected ***");
                    return Symbol.for("Connected");
               }

               if (line.includes("Not connected"))
               {
                    Utils.logInfo("*** Not Connected ***");
                    return Symbol.for("NotConnected");
               }

               if (line.includes("Disconnected"))
               {
                    Utils.logInfo("*** Disconnected ***");
                    return Symbol.for("Disconnected");
               }

               if (line.includes('Connecting') || line.includes('Disconnecting') || line.includes('Reconnecting'))
               {
                    Utils.logInfo("*** Negotiating Connection Status ***");
                    return Symbol.for("Pending");
               }

               if (line.includes("A new version is available"))
               {
                    Utils.logInfo("*** Update Available ***");
               }

               if (line.includes("- To protect your privacy if your VPN connection unexpectedly drops"))
               {
                    Utils.logInfo("*** Hints & Tips Available ***");
               }
          }

          Utils.logNewline();
          return Symbol.for("Unknown");
     }
}
