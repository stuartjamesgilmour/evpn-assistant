PKG_NAME = gnome-shell-extension-evpn-assistant
UUID = evpn-assistant@xytrexl.com

BASE_MODULES = metadata.json LICENSE CHANGELOG.md

SRC_MODULES = \
	extension.js \
	extensionmenu.js \
	evpnpanelmenu.js \
	evpntoolkit.js \
	utils.js \
	prefs.js \
	stylesheet.css

PREFS_MODULES = \
    settingsPage.js

EXTRA_DIRECTORIES = media menustructure

INSTALLBASE = $(HOME)/.local/share/gnome-shell/extensions
INSTALLTYPE = local

# Set a git version for self builds from the latest git tag with the
# revision and current short commit SHA1.
#
# Not set if VERSION is explicitly passed.

GIT_VER = $(shell git describe --long --tags 2>/dev/null | \
	sed 's/^v//;s/\([^-]*-g\)/r\1/;s/-/./g')

# VERSION supplied on the command line takes precedence.
ifdef VERSION
	ZIPVER = -v$(VERSION)
else
	ZIPVER = -v$(shell sed -n '/"version"/s/.*"version":[[:space:]]*//p' \
		metadata.json | sed 's/[,"]//g')
endif

.PHONY: all clean extension install install-local zip-file

all: extension


# ----------------------------------------------------------------------
# Clean
# ----------------------------------------------------------------------

clean:
	rm -f ./schemas/gschemas.compiled
	rm -rf ./_build


# ----------------------------------------------------------------------
# Compile GSettings schema
# ----------------------------------------------------------------------

extension: ./schemas/gschemas.compiled


./schemas/gschemas.compiled: ./schemas/org.gnome.shell.extensions.evpn-assistant.gschema.xml
	glib-compile-schemas ./schemas/


# ----------------------------------------------------------------------
# Install locally
# ----------------------------------------------------------------------

install: install-local


install-local: _build
	rm -rf $(INSTALLBASE)/$(UUID)
	mkdir -p $(INSTALLBASE)/$(UUID)

	cp -r ./_build/* $(INSTALLBASE)/$(UUID)/

	rm -rf ./_build

	echo "Installed $(PKG_NAME) to:"
	echo "$(INSTALLBASE)/$(UUID)"


# ----------------------------------------------------------------------
# Build release ZIP
# ----------------------------------------------------------------------

zip-file: _build
	cd _build && \
	zip -qr "../$(PKG_NAME)$(ZIPVER).zip" .

	rm -rf ./_build


# ----------------------------------------------------------------------
# Build extension
# ----------------------------------------------------------------------

_build: all
	rm -rf ./_build

	mkdir -p _build/preferences
	mkdir -p _build/schemas

	# Core extension files
	cp $(BASE_MODULES) \
	   $(SRC_MODULES) \
		_build/

	# Preferences modules
	cp $(addprefix preferences/, $(PREFS_MODULES)) \
		 _build/preferences/

	# Additional resources
	cp -r $(EXTRA_DIRECTORIES) _build/

	# GSettings schema
	cp schemas/*.xml _build/schemas/
	cp schemas/gschemas.compiled _build/schemas/

ifdef VERSION
	sed -i 's/"version": .*/"version": $(VERSION)/' \
		_build/metadata.json
else ifneq ($(strip $(GIT_VER)),)
	sed -i '/"version": .*/i\  "git-version": "$(GIT_VER)",' \
		_build/metadata.json
endif