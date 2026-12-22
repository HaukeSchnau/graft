{
  description = "Graft CI toolchain";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    projects-sdk = {
      url = "github:HaukeSchnau/projects-sdk/v0.10.0";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs =
    { nixpkgs, projects-sdk, ... }:
    {
      devShells = nixpkgs.lib.genAttrs [ "aarch64-linux" "x86_64-linux" ] (
        system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
          tools = import "${projects-sdk}/lib/toolchain.nix" {
            inherit pkgs;
            root = ./.;
            realNode = true;
          };
        in
        {
          ci = pkgs.mkShellNoCC {
            packages = builtins.attrValues tools ++ [ pkgs.jq ];
          };
        }
      );
    };
}
